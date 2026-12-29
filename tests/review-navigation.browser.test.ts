import { afterEach, describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import puppeteer, { type Page } from "puppeteer";

import { addOutline } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/outline";
import { renderPages } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/render-page";
import { passage, removeReviewFiles, reviewFile, saveReview, withLiveReview } from "./support/live-review";

afterEach(removeReviewFiles);
const executablePath = await puppeteer.executablePath();
const text = (n: number) => `Paragraph ${n} says something about the launch that takes a little more than one line on a normal screen.`;
const names = ["Dates", "Costs & <more>", "Risks", "People", "Rollback"];
const source = `# Plan\n\nIntro.\n\n${names.map((name, i) => `## ${name.replace("<", "\\<")}\n\n${[0, 1, 2, 3].map((k) => text(i * 10 + k)).join("\n\n")}\n`).join("\n")}`;

async function commented() {
  const file = await reviewFile(source);
  const ids: string[] = [];
  // Two on one line, one in another section, one resolved, and one on the document.
  for (const [quote, n] of [["launch", 20], ["normal screen", 20], ["something", 1], ["little", 30]] as const) {
    const { items } = await saveReview(file, { action: "comment", message: `About ${quote}`, place: passage(quote, text(n)) });
    ids.push(items.find((item) => item.text === `About ${quote}`)!.id);
  }
  await saveReview(file, { action: "resolve", targetId: ids[3], message: "Settled" });
  const { items } = await saveReview(file, { action: "comment", message: "Whole document" });
  ids.push(items.at(-1)!.id);
  return { file, ids };
}

async function withPage(file: string, width: number, run: (page: Page) => Promise<void>): Promise<void> {
  await withLiveReview(file, async (url) => {
    const browser = await puppeteer.launch({ executablePath, args: process.env.CI ? ["--no-sandbox"] : [] });
    try {
      const page = await browser.newPage();
      await page.setViewport({ width, height: 800 });
      page.setDefaultTimeout(5000);
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(String(error)));
      page.on("dialog", (dialog) => void dialog.accept());
      await page.goto(url);
      await run(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      expect(errors).toEqual([]);
    } finally {
      await browser.close();
    }
  });
}
const focused = (page: Page) => page.evaluate(() => (document.activeElement as HTMLElement).dataset.reviewSummary);
const fold = (page: Page, n: number) => page.evaluate((index) => ([...document.querySelectorAll(".muse-fold")][index] as HTMLElement).click(), n);
const visible = (page: Page, part: string) => page.evaluate((words) => [...document.querySelectorAll("article p")].find((node) => node.textContent!.includes(words))!.getClientRects().length > 0, part);

describe.skipIf(!process.env.CI && !existsSync(executablePath))("finding the way", () => {
  test("at 1280 px threads stand beside their text and never overlap", async () => {
    const { file, ids } = await commented();
    await withPage(file, 1280, async (page) => {
      await page.waitForSelector(".in-margin");
      const boxes = await page.evaluate(() => [...document.querySelectorAll(".in-margin")].map((node) => {
        const { top, bottom, left, right } = node.getBoundingClientRect();
        const mark = document.getElementById(node.querySelector(".muse-review-quote")!.getAttribute("href")!.slice(1))!.getBoundingClientRect();
        return { id: (node as HTMLElement).dataset.reviewSummary, top, bottom, left, right, mark: mark.top, textRight: document.querySelector("article")!.getBoundingClientRect().right };
      }).sort((a, b) => a.top - b.top));
      expect(boxes.map(({ id }) => id)).toEqual([ids[2], ids[0], ids[1], ids[3]]);
      for (const [i, box] of boxes.entries()) {
        expect(box.left).toBeGreaterThan(box.textRight);
        expect(box.right).toBeLessThanOrEqual(1280);
        if (i) expect(box.top).toBeGreaterThanOrEqual(boxes[i - 1].bottom);
      }
      expect(Math.abs(boxes[0].top - boxes[0].mark)).toBeLessThan(4);
      expect(await page.$eval(`[data-review-summary="${ids[4]}"]`, (node) => node.classList.contains("in-margin"))).toBe(false);
      await page.setViewport({ width: 800, height: 800 });
      await page.waitForFunction(() => !document.querySelector(".in-margin"));
      await page.setViewport({ width: 1280, height: 800 });
      await page.waitForSelector(".in-margin");
    });
  }, 25000);

  for (const width of [375, 1280]) {
    test(`at ${width} px: outline, folding, next and previous`, async () => {
      const { file, ids } = await commented();
      await withPage(file, width, async (page) => {
        if (width === 375) expect(await page.$(".in-margin")).toBeNull();
        const current = () => page.$eval("[data-outline] [aria-current]", (node) => node.textContent).catch(() => null);
        expect(await page.$$eval("[data-outline] a", (nodes) => nodes.map((node) => node.textContent))).toEqual(names);
        expect(await page.$eval("[data-outline] details", (node) => (node as HTMLDetailsElement).open)).toBe(width === 1280);
        await page.evaluate(() => [...document.querySelectorAll("h2")][2].scrollIntoView({ behavior: "instant" }));
        await page.waitForFunction(() => document.querySelector("[data-outline] [aria-current]")?.textContent === "Risks");
        expect(await page.$eval("[data-outline]", (node) => Math.round(node.getBoundingClientRect().top))).toBe(0);
        if (width === 375) {
          expect(await page.$eval("[data-outline] summary", (node) => node.textContent)).toBe("Contents: Risks");
          await page.click("[data-outline] summary");
        }

        await fold(page, 2);
        expect(await visible(page, "Paragraph 20")).toBe(false);
        await page.evaluate(() => ([...document.querySelectorAll("[data-outline] a")][2] as HTMLElement).click());
        expect(await current()).toBe("Risks");
        expect(await visible(page, "Paragraph 20")).toBe(false);

        // Comments go in the order of the text, and one in a folded section opens it.
        await page.evaluate(() => (document.activeElement as HTMLElement).blur());
        const order = [ids[2], ids[0], ids[1], ids[4]];
        for (const id of order) {
          await page.keyboard.press("n");
          expect(await focused(page)).toBe(id);
        }
        expect(await visible(page, "Paragraph 20")).toBe(true);
        await page.keyboard.press("n");
        expect(await focused(page)).toBe(order[0]);
        await page.keyboard.press("p");
        expect(await focused(page)).toBe(order[3]);
        await page.click("[data-previous-comment]");
        expect(await focused(page)).toBe(order[2]);
        const seen = await page.evaluate(() => { const { top, bottom } = document.activeElement!.getBoundingClientRect(); return bottom > 0 && top < innerHeight; });
        expect(seen).toBe(true);

        // A comment link opens its section too.
        await fold(page, 0);
        await page.evaluate((id) => (document.querySelector(`[data-review-summary="${id}"] .muse-review-quote`) as HTMLElement).click(), ids[2]);
        expect(await visible(page, "Paragraph 1 ")).toBe(true);
      });
    }, 30000);
  }

  test("the next and previous bar never covers a focused button", async () => {
    const { file } = await commented();
    for (const width of [375, 1280]) {
      await withPage(file, width, async (page) => {
        await page.evaluate(() => { document.documentElement.style.scrollBehavior = "auto"; });
        const covered = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("[data-review-summary] :is(button, textarea)")].filter((control) => {
          if (!control.getClientRects().length) return false;
          scrollTo({ top: 0, behavior: "instant" });
          control.focus();
          const { left, right, top, bottom } = control.getBoundingClientRect();
          return !control.contains(document.elementFromPoint((left + right) / 2, (top + bottom) / 2));
        }).length);
        expect(covered).toBe(0);
      });
    }
  }, 25000);

  test("shortcuts do nothing while typing", async () => {
    const { file } = await commented();
    await withPage(file, 1280, async (page) => {
      await page.focus("[data-message]");
      await page.keyboard.type("open plan");
      expect(await page.$eval("[data-message]", (node) => (node as HTMLTextAreaElement).value)).toBe("open plan");
      expect(await page.evaluate(() => (document.activeElement as HTMLElement).hasAttribute("data-message"))).toBe(true);
      await page.evaluate(() => (document.activeElement as HTMLElement).blur());
      await page.keyboard.down("Meta");
      await page.keyboard.press("p").catch(() => undefined);
      await page.keyboard.up("Meta");
      expect(await focused(page)).toBeUndefined();
    });
  }, 25000);

  test("a resolved thread is one line until it is opened, and folds last through an update", async () => {
    const { file, ids } = await commented();
    await withPage(file, 1280, async (page) => {
      const thread = `[data-review-summary="${ids[3]}"]`;
      const noteShown = () => page.$eval(`${thread} .muse-review-note`, (node) => node.getClientRects().length > 0);
      expect(await noteShown()).toBe(false);
      expect(await page.$eval(thread, (node) => node.textContent)).toContain("Settled");
      await page.click(`${thread} .muse-thread-fold`);
      expect(await noteShown()).toBe(true);
      await fold(page, 1);
      await writeFile(file, (await readFile(file, "utf8")).replace(text(40), "Rewritten.").replace("## Rollback", "## Going back"));
      await page.waitForFunction(() => [...document.querySelectorAll("[data-outline] a")].at(-1)?.textContent === "Going back");
      expect(await visible(page, "Paragraph 10")).toBe(false);
      expect(await noteShown()).toBe(true);
      expect(await page.$$eval(".muse-fold", (nodes) => nodes.length)).toBe(5);
    });
  }, 25000);

  test("without scripts the outline works and every thread is in the page", async () => {
    const { file } = await commented();
    const { staticExport } = await renderPages({ source: await readFile(file, "utf8"), format: "mdx" });
    const browser = await puppeteer.launch({ executablePath, args: process.env.CI ? ["--no-sandbox"] : [] });
    try {
      const page = await browser.newPage();
      await page.setJavaScriptEnabled(false);
      await page.setViewport({ width: 1280, height: 800 });
      await writeFile(file + ".html", staticExport);
      await page.goto("file://" + file + ".html");
      const threads = await page.$$("[data-review-summary]");
      expect(threads).toHaveLength(5);
      for (const thread of threads) expect(await thread.isVisible()).toBe(true);
      const links = await page.$$(".muse-outline a");
      expect(links).toHaveLength(5);
      await links[4].click();
      await Bun.sleep(1000);
      expect((await (await page.$("#section-rollback"))!.boundingBox())!.y).toBeLessThan(110);
    } finally {
      await browser.close();
    }
  }, 25000);
});

test("heading ids are unique and leave other headings alone", () => {
  const { html, entries } = addOutline('<p id="section-a">x</p><h2>A</h2><h2>A</h2><h2><code>B</code> &amp; c</h2><h2 id="own">D</h2><h2>…</h2>', (plain) => plain);
  expect(entries).toEqual([{ id: "section-a-2", title: "A" }, { id: "section-a-3", title: "A" }, { id: "section-b-c", title: "B & c" }, { id: "section-untitled", title: "…" }]);
  expect(html).toContain('<h2 id="own">D</h2>');
  expect(html).toContain('<h2 id="section-b-c"><code>B</code> &amp; c</h2>');
});
