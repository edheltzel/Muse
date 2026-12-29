import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdtemp, readdir, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { registry } from "../plugins/Muse/components/registry.generated.ts";
import { readReviewData } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/review-data.ts";
import {
  bounded,
  runProcess,
  startServerProcess,
  type LifecycleProcess,
} from "./support/process-lifecycle.ts";

type Theme = "light" | "dark";
type Viewport = "desktop" | "mobile";

interface ExplorerServer {
  url: string;
  file: string;
  exited: Promise<number>;
  event(): Record<string, any>;
  stop(): Promise<void>;
}

interface CleanupAction {
  name: string;
  run(): Promise<void> | void;
}

interface BrowserSurface {
  name: "interactive" | "static";
  url: string;
}

interface CatalogState {
  count: string;
  examples: string[];
  links: string[];
}

interface NetworkRequest {
  url: string;
  method: string;
  status: number;
  resourceType: string;
  responseHeaders: Record<string, string>;
}

interface NetworkLog {
  success: boolean;
  data: { requests: NetworkRequest[] };
}


const repoRoot = join(import.meta.dir, "..");
const names = Object.keys(registry).sort();
const session = `muse-component-explorer-${process.pid}-${randomBytes(12).toString("hex")}`;
const operationTimeoutMs = 30_000;
const shutdownGraceMs = 2_000;
const staticQuietWindowMs = 750;
const testedAgentBrowserVersion = "0.31.1";
const expectedFontFaces = [
  { family: "Inter Tight", weight: "400", sha256: "6f32da94d4f26e98cb6ccd97034d306aa38945322c816f54a93c7d15dc0905b8" },
  { family: "Inter Tight", weight: "500", sha256: "6c0019f88d5bc179f2c972998ed8c14e779254566da9081c5e29f364a0a0aeb6" },
  { family: "Inter Tight", weight: "600", sha256: "db1a039d03ed646ef6a899f9ff92bf2f6fe382a49f1b0992066e85caf88b5be9" },
  { family: "Inter Tight", weight: "700", sha256: "9c4f02f38678f2628292d66c4f7a1a6a06af7ffac4d279359b09074e7d0f1fe0" },
  { family: "JetBrains Mono", weight: "400", sha256: "14425ba9c695763c1547f48a206b7aa60350a33ae23de09f0407877f3fcd89eb" },
  { family: "JetBrains Mono", weight: "600", sha256: "400c6bfda18d5d14acad1c15d6dcb9f8e13c015e7286317e0b9a482539bef147" },
] as const;
let agentBrowserExecutable = "";

async function runAgentBrowser(args: string[], sessionScoped: boolean): Promise<string> {
  const command = [agentBrowserExecutable, ...(sessionScoped ? ["--session", session] : []), ...args];
  const result = await runProcess({
    command,
    label: command.join(" "),
    spawn: (spawnCommand) => Bun.spawn(spawnCommand, {
      cwd: repoRoot,
      stdout: "pipe",
      stderr: "pipe",
    }) as unknown as LifecycleProcess,
    operationTimeoutMs,
    cleanupTimeoutMs: shutdownGraceMs,
  });
  assert.equal(result.exitCode, 0, `${command.join(" ")} failed:\n${result.stderr || result.stdout}`);
  return result.stdout.trim();
}

async function browser(...args: string[]): Promise<string> {
  return runAgentBrowser(args, true);
}

async function evaluate<T>(expression: string): Promise<T> {
  return JSON.parse(await browser("eval", expression)) as T;
}

async function startExplorer(parent: string): Promise<ExplorerServer> {
  const folder = await mkdtemp(join(parent, "run-"));
  const server = await startServerProcess({
    command: [process.execPath, join(repoRoot, "scripts", "component-explorer.ts"), "serve", "0", folder],
    label: "component explorer",
    spawn: (command) => Bun.spawn(command, { cwd: repoRoot, stdout: "pipe", stderr: "pipe" }) as unknown as LifecycleProcess,
    parsePort: (output) => output.match(/http:\/\/127\.0\.0\.1:(\d+)\/review\/\S+\n/)?.[1],
    startupTimeoutMs: operationTimeoutMs,
    cleanupTimeoutMs: shutdownGraceMs,
  });
  return {
    url: server.output().match(/http:\S+/)![0],
    file: join(folder, "components.mdx"),
    exited: server.exited,
    event: () => JSON.parse(server.output().split("\n").find((line) => line.startsWith("{"))!).events[0],
    stop: server.stop,
  };
}

async function pointerClick(selector: string): Promise<void> {
  const point = await evaluate<{ x: number; y: number }>(`(async () => {
    const element = document.querySelector(${JSON.stringify(selector)});
    if (!element) throw new Error('Missing pointer target: ' + ${JSON.stringify(selector)});
    element.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    // The page scrolls smoothly, so wait until an earlier scroll has ended.
    let rect = element.getBoundingClientRect();
    for (let still = 0; still < 3;) {
      await new Promise((resolve) => setTimeout(resolve, 20));
      const next = element.getBoundingClientRect();
      still = next.top === rect.top && next.left === rect.left ? still + 1 : 0;
      rect = next;
    }
    return { x: Math.round(rect.left + rect.width / 2), y: Math.round(rect.top + rect.height / 2) };
  })()`);
  await browser("mouse", "move", String(point.x), String(point.y));
  await browser("mouse", "down", "left");
  await browser("mouse", "up", "left");
}

async function setThemeWithPointer(theme: Theme): Promise<void> {
  const before = await evaluate<string>("document.documentElement.dataset.theme");
  await pointerClick("[data-theme-toggle]");
  const toggled = await evaluate<string>("document.documentElement.dataset.theme");
  assert.notEqual(toggled, before, "pointer click must toggle the theme");
  if (toggled !== theme) await pointerClick("[data-theme-toggle]");
  assert.equal(await evaluate<string>("document.documentElement.dataset.theme"), theme);
}

async function assertProductionAssets(surface: BrowserSurface): Promise<void> {
  await browser("wait", "--fn", "document.fonts && document.fonts.status === 'loaded'");
  const fonts = await evaluate<Array<{ family: string; weight: string; sha256: string }>>(`(async () => {
    const digest = async (source) => {
      const bytes = Uint8Array.from(atob(source.slice(source.indexOf(',') + 1)), (char) => char.charCodeAt(0));
      const hash = await crypto.subtle.digest('SHA-256', bytes);
      return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
    };
    const rules = Array.from(document.styleSheets).flatMap((sheet) => Array.from(sheet.cssRules)).filter((rule) => rule instanceof CSSFontFaceRule);
    return Promise.all(${JSON.stringify(expectedFontFaces)}.map(async ({ family, weight }) => {
      const rule = rules.find(({ style }) => style.fontFamily.replace(/^['"]|['"]$/g, '') === family && style.fontWeight === weight);
      const source = rule?.style.src.match(/url\\(["']?(data:[^"')]+)["']?\\)/)?.[1];
      if (!source) throw new Error('Missing embedded font: ' + family + ' ' + weight);
      return { family, weight, sha256: await digest(source) };
    }));
  })()`);
  assert.deepEqual(fonts, expectedFontFaces, `${surface.name} must embed the exact pinned font bytes`);

  const diagram = '[data-example="Mermaid"] .muse-diagram-view img';
  const width = () => evaluate<number>(`(() => {
    const image = [...document.querySelectorAll(${JSON.stringify(diagram)})].find((candidate) => candidate.getBoundingClientRect().width > 0);
    if (!image?.complete || !image.naturalWidth) throw new Error('The diagram did not render');
    return image.getBoundingClientRect().width;
  })()`);
  const before = await width();
  await pointerClick('[data-example="Mermaid"] [data-zoom="in"]');
  assert.ok((await width()) > before, `${surface.name}: zoom must enlarge the diagram`);

  const network = JSON.parse(await browser("network", "requests", "--json")) as NetworkLog;
  assert.equal(network.success, true, "agent-browser must expose the network log");
  const origin = new URL(surface.url).origin;
  const remote = network.data.requests.map(({ url }) => url).filter((url) => !url.startsWith(origin + "/") && !url.startsWith("data:") && url !== "about:blank");
  assert.deepEqual(remote, [], `${surface.name} must make no remote requests`);
}

async function catalog(): Promise<CatalogState> {
  return evaluate<CatalogState>(`(() => {
    const shown = (nodes) => [...nodes].filter((node) => node.getClientRects().length > 0);
    return {
      count: document.querySelector('[data-part-count]').textContent,
      examples: shown(document.querySelectorAll('[data-example]')).map((node) => node.dataset.example),
      links: shown(document.querySelectorAll('[data-muse-explorer] a')).map((node) => node.textContent),
    };
  })()`);
}

async function assertCatalog(surface: BrowserSurface): Promise<void> {
  const expect = (examples: string[]): CatalogState => ({ count: `${examples.length} of ${names.length} parts`, examples, links: examples });
  assert.deepEqual(await catalog(), expect(names), "the catalog must list every registry part once");

  await browser("fill", "[data-part-search]", "plansummary");
  assert.deepEqual(await catalog(), expect(["PlanSummary"]));
  await browser("fill", "[data-part-search]", "no such part");
  assert.deepEqual(await catalog(), expect([]));
  await browser("fill", "[data-part-search]", "");
  await pointerClick('[data-part-kind="Recipe"]');
  assert.deepEqual(await catalog(), expect(names.filter((name) => registry[name as keyof typeof registry].spec.family === "recipe")));
  assert.equal(await evaluate("document.querySelector('[data-part-kind=\"Recipe\"]').getAttribute('aria-pressed')"), "true");
  await pointerClick('[data-part-kind=""]');

  const example = await readFile(join(repoRoot, "plugins/Muse/components/StatusBoard/example.mdx"), "utf8");
  await pointerClick('[data-example="StatusBoard"] summary');
  await evaluate("(navigator.clipboard.writeText = async (text) => { window.copied = text; }, true)");
  await pointerClick('[data-example="StatusBoard"] [data-copy-mdx]');
  await browser("wait", "--fn", "document.querySelector('[data-example=\"StatusBoard\"] [data-copy-mdx]').textContent === 'Copied'");
  assert.equal(await evaluate<string>("window.copied"), example.trim(), `${surface.name}: Copy MDX must give the example source`);
}

async function assertNavigation(): Promise<void> {
  for (const name of [names[0], names.at(-1)!]) {
    await pointerClick(`[data-muse-explorer] a[href="#part-${name}"]`);
    await browser("wait", "--fn", `(() => {
      const rect = document.querySelector('#part-${name}').getBoundingClientRect();
      return location.hash === '#part-${name}' && rect.bottom > 0 && rect.top < innerHeight;
    })()`);
    await evaluate("(window.scrollTo({ top: 0, behavior: 'instant' }), true)");
  }
}

/** Nothing may sit on top of the search box, wherever it is on the screen. */
async function assertSearchReachable(surface: BrowserSurface, theme: Theme): Promise<void> {
  const hits = () => evaluate<boolean[]>(`(() => {
    const search = document.querySelector('[data-part-search]');
    const rect = search.getBoundingClientRect();
    const spread = (from, size) => [from + 6, from + size / 2, from + size - 6];
    return spread(rect.top, rect.height).flatMap((y) => spread(rect.left, rect.width).map((x) => document.elementFromPoint(x, y) === search));
  })()`);
  for (const position of ["start", "center", "end"]) {
    await evaluate(`(document.querySelector('[data-part-search]').scrollIntoView({ block: '${position}', behavior: 'instant' }), true)`);
    assert.deepEqual(await hits(), Array(9).fill(true), `${surface.name} ${theme} ${position}: something covers search`);
    await pointerClick("[data-part-search]");
    await browser("keyboard", "type", "T");
    assert.equal(await evaluate("document.querySelector('[data-part-search]').value"), "T", `${surface.name} ${theme} ${position}: typing must reach search`);
    await browser("fill", "[data-part-search]", "");
  }
  await evaluate(`(() => {
    const cover = Object.assign(document.createElement('div'), { id: 'cover' });
    cover.style.cssText = 'position:fixed;inset:0;z-index:99';
    document.body.append(cover);
    return true;
  })()`);
  assert.ok((await hits()).includes(false), "the check itself must notice a covered search box");
  await evaluate("(document.querySelector('#cover').remove(), true)");
}

async function runSurfaceCase(surface: BrowserSurface, viewport: Viewport, theme: Theme): Promise<void> {
  await browser("set", "viewport", ...(viewport === "mobile" ? ["390", "844"] : ["1440", "900"]));
  await browser("network", "requests", "--clear");
  await browser("open", surface.url);
  await setThemeWithPointer(theme);
  await assertProductionAssets(surface);
  await assertCatalog(surface);
  await assertNavigation();
  if (viewport === "mobile") await assertSearchReachable(surface, theme);
  assert.equal(await evaluate("document.documentElement.scrollWidth <= innerWidth"), true, `${surface.name} ${viewport}: the page scrolls sideways`);
}

async function exitCode(server: ExplorerServer): Promise<number> {
  return bounded(server.exited, operationTimeoutMs, "the explorer did not exit after the review ended");
}

async function assertReview(folder: string, start: (folder: string) => Promise<ExplorerServer>): Promise<void> {
  let server = await start(folder);
  const saved = async (id: string) => {
    await browser("wait", "--fn", `document.querySelector('[data-saved="${id}"]').textContent === 'Saved'`);
    return readReviewData(await readFile(server.file, "utf8"));
  };
  const handoffs = async () => (await readdir(dirname(server.file))).filter((name) => name.includes("handoff")).sort();
  await browser("open", server.url);
  await browser("fill", '[data-answer="owner"]', "Ann");
  await browser("press", "Tab");
  assert.equal((await saved("owner")).answers.owner, "Ann");
  await pointerClick('[data-answer="rollout"]');
  assert.equal((await saved("rollout")).answers.rollout, "One region first");
  await browser("wait", "--fn", "document.querySelector('.muse-decisions')?.textContent.includes('One region first')");
  await browser("fill", "[data-message]", "Change the order");
  await pointerClick("[data-comment]");
  await browser("wait", "[data-review-summary]");
  await pointerClick("[data-done]");
  assert.equal(await exitCode(server), 0);
  assert.equal(server.event().outcome, "changes_requested");
  assert.deepEqual(await handoffs(), [], "a change request must not write a handoff");

  const again = await runProcess({
    command: [process.execPath, join(repoRoot, "scripts", "component-explorer.ts"), "serve", "0", dirname(server.file)],
    label: "component explorer on a used folder",
    spawn: (command) => Bun.spawn(command, { cwd: repoRoot, stdout: "pipe", stderr: "pipe" }) as unknown as LifecycleProcess,
    operationTimeoutMs,
    cleanupTimeoutMs: shutdownGraceMs,
  });
  assert.notEqual(again.exitCode, 0, "the explorer must not overwrite a file in the given folder");
  assert.match(again.stderr, /EEXIST/);
  server = await start(folder);
  await browser("open", server.url);
  await pointerClick('[data-answer="rollout"]');
  await saved("rollout");
  assert.equal(await evaluate("document.querySelector('[data-approve]').disabled"), true, "an unchecked required item must stop approval");
  await pointerClick('[data-check="rehearsed"]');
  assert.equal((await saved("rehearsed")).checklist.rehearsed, true);
  await pointerClick("[data-approve]");
  assert.equal(await exitCode(server), 0);
  assert.equal(server.event().outcome, "approved");
  assert.deepEqual(await handoffs(), ["components.agent-handoff.json", "components.agent-handoff.md"]);
  const handoff = JSON.parse(await readFile(join(dirname(server.file), "components.agent-handoff.json"), "utf8"));
  assert.equal(handoff.status, "approved");
  assert.equal(handoff.answers.rollout, "One region first");
  assert.ok(handoff.verification.includes("Rollback was rehearsed"));
}

async function assertStaticWritesNothing(surface: BrowserSurface, file: string): Promise<void> {
  await browser("open", surface.url);
  await browser("network", "requests", "--clear");
  const before = await stat(file);
  assert.equal(await evaluate("[...document.querySelectorAll('[data-answer], [data-check]')].every((control) => control.disabled)"), true, "static controls must be disabled");
  assert.equal(await evaluate("document.querySelector('.muse-feedback') === null"), true, "a static export has no review panel");
  await pointerClick('[data-answer="rollout"]');
  await pointerClick('[data-check="rehearsed"]');
  await Bun.sleep(staticQuietWindowMs);
  const network = JSON.parse(await browser("network", "requests", "--json")) as NetworkLog;
  assert.deepEqual(network.data.requests.filter(({ url }) => !url.startsWith("data:")), [], "a static export must make no requests");
  assert.equal((await stat(file)).mtimeMs, before.mtimeMs, "a static export must not be changed");
}

interface SessionInfoLog {
  success: boolean;
  data: { active: boolean; pid: number | null; session: string };
}

interface SessionListLog {
  success: boolean;
  data: { sessions: string[] };
}

function sessionProcessExists(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function waitForSessionProcessExit(pid: number, label: string): Promise<void> {
  const wait = (async () => {
    while (sessionProcessExists(pid)) await Bun.sleep(10);
  })();
  await bounded(wait, shutdownGraceMs, `${label} remained alive`);
}

async function terminateSessionProcess(pid: number): Promise<void> {
  process.kill(pid, "SIGTERM");
  try {
    await waitForSessionProcessExit(pid, `agent-browser session ${session} after SIGTERM`);
  } catch (termError) {
    process.kill(pid, "SIGKILL");
    try {
      await waitForSessionProcessExit(pid, `agent-browser session ${session} after SIGKILL`);
    } catch (killError) {
      throw new AggregateError([termError, killError], `agent-browser session ${session} could not be terminated`);
    }
  }
}

async function waitForSessionAbsence(): Promise<void> {
  const wait = (async () => {
    while (true) {
      const sessions = JSON.parse(await runAgentBrowser(["session", "list", "--json"], false)) as SessionListLog;
      assert.equal(sessions.success, true);
      if (!sessions.data.sessions.includes(session)) return;
      await Bun.sleep(25);
    }
  })();
  await bounded(wait, shutdownGraceMs, `named session ${session} survived cleanup`);
}

async function cleanupBrowserSession(): Promise<void> {
  const info = JSON.parse(await browser("session", "info", "--json")) as SessionInfoLog;
  assert.equal(info.success, true, "session metadata must be available for targeted cleanup");
  assert.equal(info.data.session, session);
  try {
    await browser("close");
  } catch (closeError) {
    if (!info.data.pid) {
      throw new AggregateError([closeError], `targeted close failed and session ${session} exposed no process metadata`);
    }
    await terminateSessionProcess(info.data.pid).catch((fallbackError) => {
      throw new AggregateError([closeError, fallbackError], `targeted close and PID fallback failed for session ${session}`);
    });
  }

  await waitForSessionAbsence();
  if (info.data.pid) assert.equal(sessionProcessExists(info.data.pid), false, `session process ${info.data.pid} survived cleanup`);
}

const cleanupStack: CleanupAction[] = [];
const lifecycle: string[] = [];
const cleanupErrors: unknown[] = [];
let fixtureDir: string | undefined;
let testFailure: unknown;
let agentBrowserVersion = "unknown";

function registerCleanup(action: CleanupAction): void {
  cleanupStack.push(action);
  lifecycle.push(`setup:${action.name}`);
}

try {
  const packageManifest = JSON.parse(await readFile(join(repoRoot, "package.json"), "utf8")) as {
    config?: { testedAgentBrowserVersion?: string };
  };
  assert.equal(packageManifest.config?.testedAgentBrowserVersion, testedAgentBrowserVersion, "package.json must declare the tested agent-browser compatibility version");
  const localAgentBrowser = join(repoRoot, "node_modules", ".bin", "agent-browser");
  const agentBrowserPath = existsSync(localAgentBrowser) ? localAgentBrowser : Bun.which("agent-browser");
  if (!agentBrowserPath) {
    throw new Error("Missing required executable: agent-browser. Pin agent-browser@0.31.1 and run `vp install` before `vp run component-explorer:test-browser`.");
  }
  agentBrowserExecutable = agentBrowserPath;
  agentBrowserVersion = await runAgentBrowser(["--version"], false);
  assert.equal(agentBrowserVersion, `agent-browser ${testedAgentBrowserVersion}`, `This repository is tested only with agent-browser ${testedAgentBrowserVersion}`);
  await runAgentBrowser(["doctor", "--offline", "--quick"], false);

  fixtureDir = await mkdtemp(join(tmpdir(), "muse-component-explorer-"));
  const isolatedFixture = fixtureDir;
  registerCleanup({
    name: "fixture",
    async run() {
      await rm(isolatedFixture, { recursive: true, force: true });
      assert.equal(existsSync(isolatedFixture), false, "isolated fixture cleanup must be observable");
    },
  });
  const rendered = await runProcess({
    command: [process.execPath, join(repoRoot, "scripts", "component-explorer.ts"), "render", isolatedFixture],
    label: "component explorer render",
    spawn: (command) => Bun.spawn(command, { cwd: repoRoot, stdout: "pipe", stderr: "pipe" }) as unknown as LifecycleProcess,
    operationTimeoutMs,
    cleanupTimeoutMs: shutdownGraceMs,
  });
  assert.equal(rendered.exitCode, 0, rendered.stderr);
  const staticFile = join(isolatedFixture, "component-explorer.html");

  const running = new Set<() => Promise<void>>();
  const start = async (folder: string) => {
    const server = await startExplorer(folder);
    running.add(server.stop);
    return server;
  };
  const files = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response(Bun.file(staticFile)) });
  registerCleanup({
    name: "server",
    async run() {
      await files.stop(true);
      await Promise.all([...running].map((stop) => stop()));
    },
  });

  registerCleanup({ name: "browser", run: cleanupBrowserSession });
  await browser("open", "about:blank");

  const explorer = await start(isolatedFixture);
  const surfaces: BrowserSurface[] = [
    { name: "interactive", url: explorer.url },
    { name: "static", url: `http://127.0.0.1:${files.port}/` },
  ];
  for (const surface of surfaces) {
    for (const viewport of ["desktop", "mobile"] as const) {
      for (const theme of ["light", "dark"] as const) {
        await runSurfaceCase(surface, viewport, theme);
      }
    }
  }
  await assertReview(isolatedFixture, start);
  await assertStaticWritesNothing(surfaces[1], staticFile);
} catch (error) {
  testFailure = error;
} finally {
  for (const action of cleanupStack.reverse()) {
    lifecycle.push(`cleanup:${action.name}:start`);
    try {
      await action.run();
      lifecycle.push(`cleanup:${action.name}:done`);
    } catch (error) {
      lifecycle.push(`cleanup:${action.name}:failed`);
      cleanupErrors.push(new Error(`Failed to clean up ${action.name}`, { cause: error }));
    }
  }
}

console.log(`component explorer lifecycle: ${lifecycle.join(" -> ")}`);
if (testFailure) cleanupErrors.unshift(testFailure);
if (cleanupErrors.length > 0) {
  throw new AggregateError(cleanupErrors, "Component explorer browser contract or cleanup failed");
}
assert.deepEqual(
  lifecycle.filter((event) => event.endsWith(":done")),
  ["cleanup:browser:done", "cleanup:server:done", "cleanup:fixture:done"],
  "browser, server, and fixture must clean up in reverse acquisition order",
);
console.log(`component explorer browser contract passed (${agentBrowserVersion}; diagram and pinned fonts)`);
