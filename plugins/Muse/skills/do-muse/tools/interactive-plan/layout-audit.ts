import { existsSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export type LayoutProblemKind = "clipped" | "off-screen" | "overlap" | "covered" | "contrast";

export interface LayoutProblem {
  kind: LayoutProblemKind;
  /** The slide or block, as the end of a link: `#slide-costs`. Empty when nothing above the text has an id. */
  anchor: string;
  text: string;
  detail: string;
  /** Where it shows: `1280 px light`. */
  views: string[];
}

/** No usable Chrome. The layout is then unknown, which is not the same as good. */
export class NoChromeError extends Error {}

const INSTALLED = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
];
const ON_PATH = ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "microsoft-edge"];

export function findChrome(): string {
  const chosen = process.env.MUSE_CHROME;
  const found = chosen === undefined ? INSTALLED.find((path) => existsSync(path)) ?? ON_PATH.map((name) => Bun.which(name)).find(Boolean) : existsSync(chosen) && chosen;
  if (!found) throw new NoChromeError(chosen === undefined ? "Chrome is not installed. Install it, or set MUSE_CHROME to a Chromium browser." : `MUSE_CHROME points to ${chosen || "nothing"}, which does not exist.`);
  return found;
}

type Send = <T = any>(method: string, params?: object) => Promise<T>;

/** Starts Chrome with an empty profile, gives `run` one blank tab, and cleans up. */
async function withTab<T>(run: (send: Send) => Promise<T>): Promise<T> {
  const chrome = findChrome();
  const profile = await mkdtemp(join(tmpdir(), "muse-chrome-"));
  const root = process.getuid?.() === 0 || Boolean(process.env.CI);
  let child: Bun.Subprocess<"ignore", "ignore", "pipe"> | undefined;
  let socket: WebSocket | undefined;
  try {
    child = Bun.spawn([chrome, "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--no-default-browser-check", "--use-mock-keychain", "--password-store=basic", "--hide-scrollbars", ...(root ? ["--no-sandbox"] : []), "about:blank"], { stdin: "ignore", stdout: "ignore", stderr: "pipe" });
    const running = child;
    const late = setTimeout(() => running.kill("SIGKILL"), 20_000);
    let log = "";
    let address: string | undefined;
    for await (const chunk of running.stderr) {
      log += new TextDecoder().decode(chunk);
      address = /DevTools listening on (ws:\/\/\S+)/.exec(log)?.[1];
      if (address) break;
    }
    clearTimeout(late);
    if (!address) throw new NoChromeError(`Chrome did not start.${log.trim() ? ` It said: ${log.trim().split("\n").at(-1)}` : ""}`);

    const waiting = new Map<number, { resolve: (value: any) => void; reject: (error: Error) => void }>();
    socket = new WebSocket(address);
    const fail = () => { for (const { reject } of waiting.values()) reject(new Error("Chrome stopped during the check.")); waiting.clear(); };
    socket.onclose = fail;
    socket.onmessage = ({ data }) => {
      const message = JSON.parse(String(data));
      const call = waiting.get(message.id);
      if (!call) return;
      waiting.delete(message.id);
      if (message.error) call.reject(new Error(message.error.message));
      else call.resolve(message.result);
    };
    await new Promise<void>((resolve, reject) => { socket!.onopen = () => resolve(); socket!.onerror = () => reject(new NoChromeError("Chrome does not answer.")); });
    let id = 0;
    const call = (method: string, params: object, sessionId?: string) => new Promise<any>((resolve, reject) => {
      waiting.set(++id, { resolve, reject });
      socket!.send(JSON.stringify({ id, method, params, sessionId }));
    });
    const { targetId } = await call("Target.createTarget", { url: "about:blank" });
    const { sessionId } = await call("Target.attachToTarget", { targetId, flatten: true });
    return await run((method, params = {}) => call(method, params, sessionId));
  } finally {
    // Killing only the main process leaves helpers that can write the profile again after it is deleted.
    const open = socket?.readyState === WebSocket.OPEN;
    if (open) socket!.send(JSON.stringify({ id: 0, method: "Browser.close" }));
    const late = setTimeout(() => child?.kill("SIGKILL"), open ? 2000 : 0);
    await child?.exited;
    clearTimeout(late);
    socket?.close();
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
}

type Finding = Omit<LayoutProblem, "views">;

/** Runs inside the page, so it may only use what is in it. */
async function inspectPage(): Promise<Finding[]> {
  const found: Finding[] = [];
  const style = document.createElement("style");
  // Without this, elements that ignore the pointer are missing from the stack under a point.
  style.textContent = "*, ::before, ::after { pointer-events: auto !important; }";
  document.head.append(style);

  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const pen = canvas.getContext("2d", { willReadFrequently: true })!;
  const known = new Map<string, number[]>();
  const rgba = (color: string): number[] => {
    let value = known.get(color);
    if (!value) {
      pen.clearRect(0, 0, 1, 1);
      pen.fillStyle = color;
      pen.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = pen.getImageData(0, 0, 1, 1).data;
      known.set(color, value = [r, g, b, a / 255]);
    }
    return value;
  };
  const over = ([r, g, b, a]: number[], below: number[]) => [r, g, b].map((channel, i) => channel * a + below[i] * (1 - a));
  const light = (color: number[]) => color.slice(0, 3).map((value) => { const c = value / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }).reduce((sum, value, i) => sum + value * [0.2126, 0.7152, 0.0722][i], 0);
  const ratio = (a: number[], b: number[]) => { const [x, y] = [light(a), light(b)]; return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

  const anchorOf = (node: Element): string => {
    const own = node.closest(".slide");
    if (own) return `#${own.id || `slide-${[...document.querySelectorAll(".slide")].indexOf(own) + 1}`}`;
    const near = node.closest("main [id], article [id], section[id]");
    if (near) return `#${near.id}`;
    const before = [...document.querySelectorAll(":is(h1, h2, h3, h4)[id]")].filter((heading) => heading.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING).at(-1);
    return before ? `#${before.id}` : "";
  };
  const add = (kind: LayoutProblemKind, node: Element, detail: string) => {
    const text = (node.textContent ?? "").replace(/\s+/g, " ").trim();
    found.push({ kind, anchor: anchorOf(node), text: text.length > 60 ? `${text.slice(0, 59)}…` : text, detail });
  };

  // Each element that holds text itself, with the boxes of its lines.
  const texts = new Map<Element, Range[]>();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const parent = node.parentElement;
    if (!node.nodeValue?.trim() || !parent || parent.closest("script, style, noscript, textarea, select, title, desc")) continue;
    if (!parent.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const ranges = texts.get(parent);
    if (ranges) ranges.push(range);
    else texts.set(parent, [range]);
  }
  const boxes = (ranges: Range[]) => ranges.flatMap((range) => [...range.getClientRects()]).filter((box) => box.width > 0 && box.height > 0);

  for (const [node, ranges] of [...texts]) {
    const lines = boxes(ranges);
    let position = getComputedStyle(node).position;
    let right = 0, bottom = 0;
    let [openX, openY, hidden] = [true, true, !lines.length];
    for (let up: Element | null = node; up && !hidden; up = up.parentElement) {
      const css = getComputedStyle(up);
      // Text for screen readers only.
      if (up instanceof HTMLElement && css.position === "absolute" && up.clientWidth <= 2 && up.clientHeight <= 2 || css.clipPath.startsWith("inset(50%")) hidden = true;
      if (up !== node && position === "absolute" && css.position === "static" && css.transform === "none") continue;
      if (up !== node || css.display !== "inline") {
        const outer = up.getBoundingClientRect();
        const html = up instanceof HTMLElement;
        const box = html ? { left: outer.left + up.clientLeft, top: outer.top + up.clientTop, right: outer.left + up.clientLeft + up.clientWidth, bottom: outer.top + up.clientTop + up.clientHeight } : outer;
        const root = up === document.body || up === document.documentElement;
        if (openX && !root) {
          if (/hidden|clip/.test(css.overflowX) && css.textOverflow !== "ellipsis") for (const line of lines) right = Math.max(right, line.right - box.right, box.left - line.left);
          if (/auto|scroll/.test(css.overflowX)) openX = false;
        }
        if (openY && !root) {
          if (/hidden|clip/.test(css.overflowY) && css.webkitLineClamp === "none") for (const line of lines) {
            const lost = Math.max(line.bottom - box.bottom, box.top - line.top);
            // The box of a line is taller than its letters.
            if (lost > line.height * 0.25) bottom = Math.max(bottom, lost);
          }
          if (/auto|scroll/.test(css.overflowY)) openY = false;
        }
      }
      if (css.position === "fixed") { openX = false; break; }
      if (css.position !== "static") position = css.position;
    }
    if (hidden) { texts.delete(node); continue; }
    if (right > 4 || bottom > 4) add("clipped", node, `${Math.round(Math.max(right, bottom))} px of the text is cut off at the ${right > bottom ? "side" : "top or bottom"}`);
    else if (openX) {
      const out = Math.max(...lines.map((line) => Math.max(line.right + scrollX - innerWidth, -(line.left + scrollX))));
      if (out > 4) add("off-screen", node, `the text runs ${Math.round(out)} px past the edge of the page`);
    }
  }

  // Two texts on top of each other. Sorted by height on the page, each only meets the ones that start above its end.
  const quiet = (node: Element) => Boolean(node.closest('[aria-hidden="true"], :disabled'));
  // The box of a line reaches above and below its letters, so a fifth is taken off each end.
  const letters = (box: DOMRect) => new DOMRect(box.left, box.top + box.height / 5, box.width, box.height * 0.6);
  const lines = [...texts].filter(([node]) => !quiet(node)).flatMap(([node, ranges]) => boxes(ranges).map((box) => ({ node, box: letters(box) }))).sort((a, b) => a.box.top - b.box.top);
  const met = new Set<Element>();
  lines.forEach(({ node, box }, i) => {
    for (let j = i + 1; j < lines.length && lines[j].box.top < box.bottom; j += 1) {
      const other = lines[j];
      if (other.node === node || node.contains(other.node) || other.node.contains(node) || met.has(other.node)) continue;
      const width = Math.min(box.right, other.box.right) - Math.max(box.left, other.box.left);
      const height = Math.min(box.bottom, other.box.bottom) - other.box.top;
      if (width < 4 || height < Math.min(box.height, other.box.height) * 0.4) continue;
      met.add(other.node);
      add("overlap", other.node, `it lies on top of "${(node.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 40)}"`);
    }
  });

  // What lies under and over each text. Only the part of the page on the screen can be asked.
  for (const [node, ranges] of texts) {
    if (quiet(node)) continue;
    node.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
    const line = boxes(ranges).find((box) => box.left >= 0 && box.top >= 0 && box.right <= innerWidth + 1 && box.bottom <= innerHeight + 1);
    if (!line) continue;
    const stack = document.elementsFromPoint(line.left + line.width / 2, line.top + line.height / 2);
    const at = stack.findIndex((item) => item === node || node.contains(item));
    const start = at < 0 ? stack.findIndex((item) => item.contains(node)) : at;
    if (start < 0) continue;
    const cover = stack.slice(0, start).find((item) => !item.contains(node) && !(item instanceof SVGElement) && (item.matches("img, video, canvas, iframe") || rgba(getComputedStyle(item).backgroundColor)[3] > 0.9) && getComputedStyle(item).position !== "fixed");
    if (cover) { add("covered", node, `a ${cover.tagName.toLowerCase()} lies on top of it`); continue; }
    if (node instanceof SVGElement) continue;
    const layers: number[][] = [];
    let unknown = false;
    for (const item of stack.slice(start)) {
      const css = getComputedStyle(item);
      if (item instanceof SVGElement || item.matches("img, video, canvas") || css.backgroundImage !== "none") { unknown = true; break; }
      const layer = rgba(css.backgroundColor);
      if (layer[3] > 0) layers.push(layer);
      if (layer[3] === 1) break;
    }
    if (unknown) continue;
    const below = layers.reduceRight((color, layer) => over(layer, color), [255, 255, 255]);
    let opacity = 1;
    for (let up: Element | null = node; up; up = up.parentElement) opacity *= Number(getComputedStyle(up).opacity);
    const ink = rgba(getComputedStyle(node).color);
    const contrast = ratio(over([ink[0], ink[1], ink[2], ink[3] * opacity], below), below);
    // Rounded down, so that 4.49 does not read as a pass.
    if (contrast < 4.5) add("contrast", node, `contrast ${(Math.floor(contrast * 100) / 100).toFixed(2)}:1, and 4.5:1 is needed`);
  }
  style.remove();
  return found;
}

interface View { width: number; height: number; theme: "light" | "dark" }

/** Opens a finished page or deck in Chrome and reports what a reader could not read. */
export async function auditLayout(html: string, sheet?: string): Promise<LayoutProblem[]> {
  return withTab(async (send) => {
    const evaluate = async <T>(expression: string): Promise<T> => {
      const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
      if (exceptionDetails) throw new Error(`The page failed during the check: ${exceptionDetails.exception?.description ?? exceptionDetails.text}`);
      return result.value;
    };
    const show = async ({ width, height, theme }: View) => {
      await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
      await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: theme }, { name: "prefers-reduced-motion", value: "reduce" }] });
      const { errorText } = await send("Page.navigate", { url: `${pathToFileURL(html).href}?${theme}${width}#slide-1.only` });
      if (errorText) throw new Error(`Chrome could not open ${html}: ${errorText}`);
      await evaluate(`(async () => {
        while (document.readyState !== "complete") await new Promise(done => setTimeout(done, 20));
        for (let i = 0; i < 500 && document.querySelector(".deck") && window.SlideEngine && !window.engine; i += 1) await new Promise(done => setTimeout(done, 20));
        if (document.querySelector(".deck") && window.SlideEngine && !window.engine) throw new Error("The slides did not start. Look at the start script at the end of the deck.");
        await document.fonts.ready;
        document.documentElement.style.scrollBehavior = "auto";
        const still = document.createElement("style");
        still.textContent = "*, ::before, ::after { transition: none !important; animation: none !important; }";
        document.head.append(still);
        await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
      })()`);
    };
    const picture = async (clip?: object): Promise<string> => (await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: Boolean(clip), ...(clip ? { clip } : {}) })).data;

    await send("Page.enable");
    await show({ width: 1280, height: 720, theme: "light" });
    const slides = await evaluate<string[]>(`[...document.querySelectorAll(".deck > .slide")].map((slide, i) => slide.id || "slide-" + (i + 1))`);
    const views: View[] = slides.length
      ? [{ width: 1280, height: 720, theme: "light" }, { width: 1280, height: 720, theme: "dark" }]
      : [{ width: 1280, height: 800, theme: "light" }, { width: 375, height: 800, theme: "dark" }];

    const problems = new Map<string, LayoutProblem>();
    const pictures: { label: string; data: string }[] = [];
    for (const view of views) {
      await show(view);
      const name = `${view.width} px ${view.theme}`;
      for (const finding of await evaluate<Finding[]>(`(${inspectPage.toString()})()`)) {
        // One color on one slide is one problem, however many words have it.
        const key = finding.kind === "contrast" ? `${finding.kind} ${finding.anchor} ${finding.detail}` : `${finding.kind} ${finding.anchor} ${finding.text}`;
        const same = problems.get(key);
        if (!same) problems.set(key, { ...finding, views: [name] });
        else if (!same.views.includes(name)) same.views.push(name);
      }
      if (!sheet) continue;
      if (slides.length) {
        if (view.theme === "dark") continue;
        for (const [i, id] of slides.entries()) {
          await evaluate(`document.querySelectorAll(".deck > .slide")[${i}].scrollIntoView({ behavior: "instant" }), new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))`);
          pictures.push({ label: `${i + 1} #${id}`, data: await picture() });
        }
      } else {
        const height = await evaluate<number>("scrollTo(0, 0), Math.min(document.documentElement.scrollHeight, 8000)");
        pictures.push({ label: name, data: await picture({ x: 0, y: 0, width: view.width, height, scale: 1 }) });
      }
    }

    if (sheet) {
      const width = slides.length ? 1360 : 1720;
      await send("Emulation.setDeviceMetricsOverride", { width, height: 800, deviceScaleFactor: 1, mobile: false });
      await send("Page.navigate", { url: "about:blank" });
      const size = await evaluate<number>(`(async pictures => {
        document.body.style.cssText = "margin:0;padding:20px;background:#fff;color:#111;font:13px ui-monospace,monospace;display:${slides.length ? "grid;grid-template-columns:repeat(3,1fr)" : "flex;align-items:flex-start"};gap:20px";
        for (const { label, data } of pictures) {
          const figure = document.createElement("figure");
          figure.style.cssText = "margin:0;min-width:0";
          const image = new Image();
          image.src = "data:image/png;base64," + data;
          image.style.cssText = "display:block;max-width:100%;outline:1px solid #ccc";
          const caption = document.createElement("figcaption");
          caption.textContent = label;
          caption.style.cssText = "margin-top:6px;overflow-wrap:anywhere";
          figure.append(image, caption);
          document.body.append(figure);
          await image.decode();
        }
        return document.documentElement.scrollHeight;
      })(${JSON.stringify(pictures)})`);
      await writeFile(sheet, Buffer.from(await picture({ x: 0, y: 0, width, height: size, scale: 1 }), "base64"));
    }
    return [...problems.values()];
  });
}
