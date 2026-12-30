import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import puppeteer, { type Browser, type Page } from "puppeteer";

import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { inlineDeck } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/inline-assets";
import { renderPages } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/render-page";

const chromeAvailable = existsSync(await puppeteer.executablePath());

describe.skipIf(!chromeAvailable && !process.env.CI)("Poncho Mermaid browser controls", () => {
  let browser: Browser | undefined;

  beforeAll(async () => {
    browser = await puppeteer.launch({
      executablePath: await puppeteer.executablePath(),
      headless: true,
      args: process.env.CI ? ["--no-sandbox", "--disable-setuid-sandbox"] : [],
    });
  });

  afterAll(async () => {
    if (browser?.connected) await browser.close();
  });

  async function withPage(run: (page: Page) => Promise<void>): Promise<void> {
    const page = await browser!.newPage();
    page.setDefaultTimeout(3000);
    try {
      await run(page);
    } finally {
      if (!page.isClosed()) await page.close();
    }
  }

  const source = (extra = "") => `<div id="class-collision" className="muse-diagram">not a diagram</div><div data-muse-diagram-root="invalid" />\n<Mermaid caption="A to B" source={"graph TD; A-->B"} />\n${extra}`;

  test("initialization ignores user content reusing the diagram class", async () => {
    await withPage(async (page) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push((error as Error).message));
      const pages = await renderPages({ source: source(), format: "mdx", path: "diagram.mdx" });
      await page.setContent(pages.index, { waitUntil: "load" });
      await page.waitForFunction(() => {
        const tools = document.querySelector("[data-muse-diagram-root] .muse-diagram-tools");
        return Boolean(tools && !(tools as HTMLElement).hidden);
      });
      expect(await page.evaluate(() => document.querySelectorAll("[data-muse-diagram-root] .muse-diagram-tools").length)).toBe(1);
      expect(errors).toEqual([]);
    });
  });

  test("expanded diagrams trap keyboard focus and restore it after Escape", async () => {
      await withPage(async (page) => {
        const pages = await renderPages({ source: source('<button id="outside-focus">Outside</button>'), format: "mdx", path: "diagram.mdx" });
        await page.setContent(pages.index, { waitUntil: "load" });
        const root = await page.$(".muse-diagram[data-muse-diagram-root]");
        if (!root) throw new Error("diagram root is missing");
        const expandSelector = "[data-muse-diagram-root] [data-expand]";
        await page.waitForSelector(expandSelector, { visible: true });
        await page.click(expandSelector);
        await page.focus(expandSelector);
        await page.keyboard.press("Tab");
        await page.keyboard.press("Tab");
        expect(await root.evaluate((element) => element.contains(document.activeElement))).toBe(true);
        await page.focus("#outside-focus");
        expect(await root.evaluate((element) => element.contains(document.activeElement))).toBe(true);
        await page.keyboard.press("Escape");
        expect(await root.evaluate((element) => element.classList.contains("is-expanded"))).toBe(false);
        expect(await page.$eval(expandSelector, (element) => element.getAttribute("aria-expanded"))).toBe("false");
        expect(await page.evaluate(() => (document.activeElement as HTMLElement | null)?.getAttribute("data-expand"))).toBe("");
      });
  });

  // A drawing with a known size: 400 by 900, with a dot at (100, 700).
  const drawing = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 900" width="400" height="900"><rect width="400" height="900" fill="#ddd"/><circle cx="100" cy="700" r="6"/></svg>';
  const deck = async () => {
    const html = await readFile(join(import.meta.dir, "../plugins/Muse/skills/do-muse/templates/slide-deck.html"), "utf8");
    return (await inlineDeck(html))
      .replace(/<pre class="mermaid">[\s\S]*?<\/pre>/, `<div class="mermaid">${drawing}</div>`)
      .replace(/<script type="module">[\s\S]*?<\/script>/, "<script>addEventListener('load', () => { window.engine = new SlideEngine(); });</script>")
      .replace(/<link [^>]*googleapis[^>]*>|<link [^>]*gstatic[^>]*>/g, "");
  };
  const document_ = async () => {
    const { staticExport } = await renderPages({ source: `# D\n\n<Mermaid caption="Tall" source={"flowchart TD\\n A --> B"} />\n\n${"Text.\n\n".repeat(60)}`, format: "mdx", path: "d.mdx" });
    return staticExport.replace(/src="data:image\/svg\+xml;base64,[^"]+"/g, `src="data:image/svg+xml;base64,${Buffer.from(drawing).toString("base64")}"`);
  };

  for (const [kind, make] of [["a document", document_], ["a slide", deck]] as const) {
    async function withViewer(run: (page: Page, size: () => Promise<number[]>) => Promise<void>): Promise<void> {
      await withPage(async (page) => {
        const file = join(process.env.TMPDIR ?? "/tmp", `muse-viewer-${process.pid}.html`);
        await writeFile(file, await make());
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(String(error)));
        await page.setViewport({ width: 1000, height: 800, hasTouch: true });
        await page.goto("file://" + file);
        await page.evaluate(() => { document.documentElement.style.scrollBehavior = "auto"; document.querySelector(".muse-diagram")!.scrollIntoView({ behavior: "instant" }); });
        await page.waitForFunction(() => !(document.querySelector(".muse-diagram-tools") as HTMLElement).hidden);
        await new Promise((resolve) => setTimeout(resolve, 900));
        const size = () => page.evaluate(() => {
          const node = [...document.querySelectorAll(".muse-diagram-view :is(img, svg)")].find((item) => item.getClientRects().length)!;
          const { width, height } = node.getBoundingClientRect();
          return [width, height];
        });
        await run(page, size);
        expect(errors).toEqual([]);
      });
    }
    const press = (page: Page, action: string) => page.click(`.muse-diagram-tools [data-zoom="${action}"]`);

    test(`${kind}: fit shows all of a tall drawing, and the buttons and keys change its size`, async () => {
      await withViewer(async (page, size) => {
        const view = () => page.$eval(".muse-diagram-view", (node) => [node.clientWidth, node.clientHeight, node.scrollHeight]);
        const fitted = await size();
        const [width, height, inside] = await view();
        expect(fitted[0]).toBeLessThanOrEqual(width);
        expect(fitted[1]).toBeLessThanOrEqual(height + 1);
        expect(fitted[1]).toBeGreaterThan(height * 0.95);
        expect(inside).toBeLessThanOrEqual(height + 1);
        await press(page, "actual");
        expect(await size()).toEqual([400, 900]);
        await press(page, "in");
        expect((await size())[0]).toBeCloseTo(500, 0);
        await press(page, "fit");
        expect((await size())[1]).toBeCloseTo(fitted[1], 0);

        await page.focus(".muse-diagram-view");
        await page.keyboard.press("1");
        expect((await size())[0]).toBeCloseTo(400, 0);
        await page.keyboard.press("-");
        expect((await size())[0]).toBeCloseTo(320, 0);
        await page.keyboard.press("+");
        expect((await size())[0]).toBeCloseTo(400, 0);
        await page.keyboard.press("0");
        expect((await size())[1]).toBeCloseTo(fitted[1], 0);
        for (let i = 0; i < 30; i += 1) await page.keyboard.press("+");
        expect((await size())[0]).toBeCloseTo(3200, -1);
      });
    }, 20000);

    test(`${kind}: Ctrl and the wheel zoom around the pointer, a plain wheel does not, and double-click fits`, async () => {
      await withViewer(async (page, size) => {
        await press(page, "actual");
        const dot = () => page.evaluate(() => {
          const node = [...document.querySelectorAll(".muse-diagram-view :is(img, svg)")].find((item) => item.getClientRects().length)!;
          const box = node.getBoundingClientRect();
          return { x: box.left + (100 / 400) * box.width, y: box.top + (700 / 900) * box.height };
        });
        await page.$eval(".muse-diagram-view", (node) => node.scrollTo(0, 400));
        const at = await dot();
        await page.mouse.move(at.x, at.y);
        const before = await size();
        await page.mouse.wheel({ deltaY: 10 });
        await new Promise((resolve) => setTimeout(resolve, 200));
        expect(await size()).toEqual(before);
        await page.$eval(".muse-diagram-view", (node) => node.scrollTo(0, 400));
        const from = await dot();
        await page.mouse.move(from.x, from.y);
        await page.keyboard.down("Control");
        await page.mouse.wheel({ deltaY: -40 });
        await page.mouse.wheel({ deltaY: -40 });
        await page.keyboard.up("Control");
        await page.waitForFunction((width) => [...document.querySelectorAll(".muse-diagram-view :is(img, svg)")].some((node) => node.getBoundingClientRect().width > width * 2), {}, before[0]);
        const to = await dot();
        expect(Math.abs(to.y - from.y)).toBeLessThan(3);
        await page.mouse.click(from.x, from.y, { count: 2 });
        expect((await size())[0]).toBeLessThan(400);
      });
    }, 20000);

    test(`${kind}: two fingers zoom`, async () => {
      await withViewer(async (page, size) => {
        await press(page, "fit");
        const [before] = await size();
        const client = await page.createCDPSession();
        const middle = await page.$eval(".muse-diagram-view", (node) => { const box = node.getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + box.height / 2 }; });
        const fingers = (gap: number) => [{ x: middle.x - gap, y: middle.y, id: 1 }, { x: middle.x + gap, y: middle.y, id: 2 }];
        await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [fingers(40)[0]] });
        await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: fingers(40) });
        for (const gap of [50, 60, 80]) await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: fingers(gap) });
        await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        expect((await size())[0] / before).toBeCloseTo(2, 0);
      });
    }, 20000);

    test(`${kind}: expand fills the window, keeps the focus inside, and Escape goes back`, async () => {
      await withViewer(async (page, size) => {
        await page.click("[data-expand]");
        const box = await page.$eval(".muse-diagram", (node) => node.getBoundingClientRect().toJSON());
        expect([box.left, box.top, box.width, box.height]).toEqual([0, 0, 1000, 800]);
        expect((await size())[1]).toBeLessThanOrEqual(800);
        for (let i = 0; i < 9; i += 1) {
          await page.keyboard.press("Tab");
          expect(await page.evaluate(() => Boolean(document.activeElement?.closest(".muse-diagram")))).toBe(true);
        }
        await page.keyboard.press("Escape");
        expect(await page.$eval(".muse-diagram", (node) => node.classList.contains("is-expanded"))).toBe(false);
        expect(await page.evaluate(() => document.activeElement?.hasAttribute("data-expand"))).toBe(true);
      });
    }, 20000);
  }

  test("zooming and panning in a slide does not change slides", async () => {
    await withPage(async (page) => {
      const file = join(process.env.TMPDIR ?? "/tmp", `muse-viewer-deck-${process.pid}.html`);
      await writeFile(file, await deck());
      await page.setViewport({ width: 1000, height: 800 });
      await page.goto("file://" + file);
      await page.evaluate(() => (window as any).engine.slides[5].scrollIntoView({ behavior: "instant" }));
      await page.waitForFunction(() => (window as any).engine.current === 5);
      await new Promise((resolve) => setTimeout(resolve, 900));
      const now = () => page.evaluate(() => (window as any).engine.current);
      await page.focus(".muse-diagram-view");
      for (const key of ["1", "+", "+", "ArrowDown", "ArrowRight", " ", "End", "0"]) await page.keyboard.press(key as "0");
      const middle = await page.$eval(".muse-diagram-view", (node) => { const box = node.getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + box.height / 2 }; });
      await page.mouse.move(middle.x, middle.y);
      await page.keyboard.down("Control");
      for (let i = 0; i < 6; i += 1) await page.mouse.wheel({ deltaY: i % 2 ? 200 : -200 });
      await page.keyboard.up("Control");
      await page.mouse.down();
      await page.mouse.move(middle.x, middle.y - 200, { steps: 4 });
      await page.mouse.up();
      await new Promise((resolve) => setTimeout(resolve, 800));
      expect(await now()).toBe(5);
      await page.evaluate(() => (document.activeElement as HTMLElement).blur());
      await page.keyboard.press("ArrowDown");
      await page.waitForFunction(() => (window as any).engine.current === 6);
    });
  }, 20000);
});

test("filling a deck twice gives the same file, and a file without the places is refused", async () => {
  const html = await readFile(join(import.meta.dir, "../plugins/Muse/skills/do-muse/templates/slide-deck.html"), "utf8");
  const once = await inlineDeck(html);
  expect(once).not.toBe(html);
  expect(await inlineDeck(once)).toBe(once);
  await expect(inlineDeck("<html></html>")).rejects.toThrow("Start from templates/slide-deck.html");
});
