import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import puppeteer from "puppeteer";

import { loadPlanFolder } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/mdx-loader.ts";
import { renderPlanHtml } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/render.ts";

const root = join(import.meta.dir, "..");
const fixtures = join(root, "tests", "fixtures", "interactive-plans");
const outDir = process.env.OFFLINE_MERMAID_OUT ?? join(root, ".empryo", "tmp", "offline-mermaid");
await mkdir(outDir, { recursive: true });

const exportPath = join(outDir, "diagram-export.html");
const html = await renderPlanHtml(await loadPlanFolder(join(fixtures, "minimal-plan")), true);
await Bun.write(exportPath, html);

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
  await page.waitForSelector(".mermaid-canvas svg", { timeout: 20_000 });
  const result = await page.evaluate(() => {
    const wrap = document.querySelector(".mermaid-wrap");
    const svg = wrap?.querySelector(".mermaid-canvas svg");
    return {
      state: wrap?.getAttribute("data-render-state"),
      groups: svg?.querySelectorAll("g").length ?? 0,
      remoteScripts: document.querySelectorAll("script[src]").length,
    };
  });
  assert.equal(result.state, "rendered");
  assert.ok(result.groups > 0, "the offline export must contain real rendered Mermaid groups");
  assert.equal(result.remoteScripts, 0);
  assert.deepEqual(blocked, [], "the export must not request anything beyond the file itself");
  await page.screenshot({ path: join(outDir, "offline-diagram.png"), fullPage: true });
  console.log(`offline mermaid contract passed (${result.groups} svg groups, 0 blocked requests); export: ${exportPath}`);
} finally {
  await browser.close();
}
