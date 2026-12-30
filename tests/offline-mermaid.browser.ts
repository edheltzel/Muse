import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import puppeteer from "puppeteer";

import { renderPages } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/render-page.ts";

const root = join(import.meta.dir, "..");
const fixtures = join(root, "tests", "fixtures", "interactive-plans");
const outDir = process.env.OFFLINE_MERMAID_OUT ?? join(root, ".empryo", "tmp", "offline-mermaid");
await mkdir(outDir, { recursive: true });

const exportPath = join(outDir, "diagram-export.html");
const source = await readFile(join(fixtures, "minimal-plan", "plan.mdx"), "utf8");
await Bun.write(exportPath, (await renderPages({ source, format: "mdx", path: "plan.mdx" })).staticExport);

const sandboxArgs = (process.env.AGENT_BROWSER_ARGS ?? "").split(",").filter(Boolean);
const browser = await puppeteer.launch({ headless: true, args: process.env.CI ? sandboxArgs : [] });
try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 1000 });
  await page.setRequestInterception(true);
  const blocked: string[] = [];
  page.on("request", (request) => {
    const url = request.url();
    if (url.startsWith("file:") || url.startsWith("data:") || url.startsWith("about:")) {
      void request.continue();
      return;
    }
    blocked.push(url);
    void request.abort("internetdisconnected");
  });
  await page.goto(`file://${exportPath}`, { waitUntil: "load" });
  const drawn = () => page.evaluate(() => [...document.querySelectorAll<HTMLImageElement>(".muse-diagram-view img")]
    .filter((image) => image.getBoundingClientRect().width > 0)
    .map((image) => ({ palette: image.className, loaded: image.complete && image.naturalWidth > 0, svg: image.src.startsWith("data:image/svg+xml") })));
  const light = await drawn();
  await page.click("[data-theme-toggle]");
  const dark = await drawn();
  for (const shown of [light, dark]) assert.deepEqual(shown.map(({ loaded, svg }) => ({ loaded, svg })), [{ loaded: true, svg: true }], "one palette must be drawn from the file itself");
  assert.notEqual(light[0].palette, dark[0].palette, "each theme must show its own palette");
  assert.equal(await page.$$eval("script[src]", (nodes) => nodes.length), 0);
  assert.deepEqual(blocked, [], "the export must not request anything beyond the file itself");
  await page.screenshot({ path: join(outDir, "offline-diagram.png"), fullPage: true });
  console.log(`offline mermaid contract passed (light and dark drawn, 0 remote requests); export: ${exportPath}`);
} finally {
  await browser.close();
}
