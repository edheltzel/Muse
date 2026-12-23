import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import puppeteer, { type Browser, type Page } from "puppeteer";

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
});