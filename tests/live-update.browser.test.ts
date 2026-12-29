import { afterEach, describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { readFile, rename, writeFile } from "node:fs/promises";
import puppeteer, { type Page } from "puppeteer";

import { readReviewData } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/review-data";
import { version } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/document-review";
import { removeReviewFiles, reviewFile, withLiveReview } from "./support/live-review";

const executablePath = await puppeteer.executablePath();
const sections = (edit: (n: number) => string = () => "") =>
  Array.from({ length: 30 }, (_, n) => `## Section ${n}\n\nText of section ${n}. ${"More words. ".repeat(20)}${edit(n)}\n`).join("\n");
const source = (body = sections(), ask = "owner | Who is on call? | required") =>
  `# Plan\n\n<Ask label="Questions">\n${ask}\nbackup | Who is the backup?\n</Ask>\n\n${body}`;

afterEach(removeReviewFiles);

async function withPage(run: (page: Page, file: string) => Promise<void>): Promise<void> {
  const file = await reviewFile(source());
  await withLiveReview(file, async (url) => {
    const browser = await puppeteer.launch({ executablePath, args: process.env.CI ? ["--no-sandbox"] : [] });
    try {
      const page = await browser.newPage();
      await page.setViewport({ width: 1280, height: 800 });
      page.setDefaultTimeout(5000);
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(String(error)));
      await page.goto(url);
      // A smooth scroll that still runs would move what the tests measure.
      await page.evaluate(() => { (window as any).sameDocument = true; document.documentElement.style.scrollBehavior = "auto"; });
      await run(page, file);
      expect(errors).toEqual([]);
    } finally {
      await browser.close();
    }
  });
}

const top = (page: Page, text: string) => page.evaluate((title) => Math.round([...document.querySelectorAll("h2")].find((node) => node.firstChild?.textContent === title)!.getBoundingClientRect().top), text);
const seeText = (page: Page, text: string) => page.waitForFunction((part) => document.querySelector("article")!.textContent!.includes(part), {}, text);
const sameDocument = (page: Page) => page.evaluate(() => (window as any).sameDocument === true);

describe.skipIf(!process.env.CI && !existsSync(executablePath))("live page updates", () => {
  test("edits above, in and below the view keep the reading position and unsent text", async () => {
    await withPage(async (page, file) => {
      await page.type("[data-message]", "Half a comment");
      await page.type('[data-answer="owner"]', "An");
      await page.evaluate(() => [...document.querySelectorAll("h2")].find((node) => node.firstChild?.textContent === "Section 15")!.scrollIntoView({ behavior: "instant" }));
      const before = await top(page, "Section 15");
      const edits: [string, (n: number) => string][] = [
        ["above", (n) => (n === 3 ? "\n\nAdded above.\n\n- one\n- two\n" : "")],
        ["inside", (n) => (n === 15 ? "\n\nAdded inside.\n" : "")],
        ["below", (n) => (n === 25 ? "\n\nAdded below.\n" : "")],
      ];
      for (const [where, edit] of edits) {
        // Editors save by renaming a new file over the old one.
        await writeFile(file + ".tmp", source(sections(edit)));
        await rename(file + ".tmp", file);
        await seeText(page, `Added ${where}.`);
        expect([where, await top(page, "Section 15")]).toEqual([where, before]);
      }
      expect(await sameDocument(page)).toBe(true);
      expect(await page.$eval("[data-message]", (node) => (node as HTMLTextAreaElement).value)).toBe("Half a comment");
      expect(await page.$eval('[data-answer="owner"]', (node) => (node as HTMLTextAreaElement).value)).toBe("An");
      expect(await page.evaluate(() => document.activeElement?.getAttribute("data-answer"))).toBe("owner");
    });
  }, 25000);

  test("typing goes on while its own block is replaced, and an answer to other words is saved only after a second look", async () => {
    await withPage(async (page, file) => {
      await page.type('[data-answer="owner"]', "Ann");
      await writeFile(file, source(sections(), "owner | Who is on call this week? | required"));
      await seeText(page, "on call this week?");
      await page.keyboard.type(" Lee");
      const again = async (id: string) => {
        await page.keyboard.press("Tab");
        await page.waitForFunction((name) => document.querySelector(`[data-saved="${name}"]`)?.textContent?.includes("The wording changed while you answered"), {}, id);
        expect(readReviewData(await readFile(file, "utf8")).answers[id]).toBeUndefined();
        await page.focus(`[data-answer="${id}"]`);
        await page.keyboard.press("Tab");
        await page.waitForFunction((name) => document.querySelector(`[data-saved="${name}"]`)?.textContent === "Saved", {}, id);
      };
      await again("owner");
      expect(readReviewData(await readFile(file, "utf8")).answers.owner).toBe("Ann Lee");

      await page.type('[data-answer="backup"]', "Bo");
      await writeFile(file, (await readFile(file, "utf8")).replace("Who is the backup?", "Who is the second person?"));
      await seeText(page, "second person?");
      expect(readReviewData(await readFile(file, "utf8")).answers.backup).toBeUndefined();
      await again("backup");
      expect(readReviewData(await readFile(file, "utf8")).answers).toEqual({ owner: "Ann Lee", backup: "Bo" });
      expect(await sameDocument(page)).toBe(true);
    });
  }, 25000);

  test("an answer someone else changes shows up, unless there is unsent text in the field", async () => {
    await withPage(async (page, file) => {
      const shown = () => page.$eval('[data-answer="owner"]', (node) => (node as HTMLTextAreaElement).value);
      const change = async (from: string, to: string) => {
        await writeFile(file, (await readFile(file, "utf8")).replace(`owner: ${from}`, `owner: ${to}`));
        await page.waitForFunction((saved) => (document.querySelector('[data-answer="owner"]') as HTMLTextAreaElement).defaultValue === saved, {}, to);
      };
      await page.type('[data-answer="owner"]', "Ann");
      await page.keyboard.press("Tab");
      await page.waitForFunction(() => document.querySelector('[data-saved="owner"]')?.textContent === "Saved");
      await change("Ann", "Bob");
      expect(await shown()).toBe("Bob");

      await page.focus('[data-answer="owner"]');
      await change("Bob", "Cid");
      expect(await shown()).toBe("Cid");
      expect(await page.evaluate(() => document.activeElement?.getAttribute("data-answer"))).toBe("owner");

      await page.keyboard.press("End");
      await page.keyboard.type(" and Dee");
      await change("Cid", "Eve");
      expect(await shown()).toBe("Cid and Dee");
    });
  }, 25000);

  test("late news about an earlier save of this page changes nothing", async () => {
    await withPage(async (page, file) => {
      await page.evaluate(() => {
        const swaps = { count: 0 };
        (window as any).swaps = swaps;
        document.addEventListener("muse:updated", () => { swaps.count += 1; });
      });
      for (const [text, saved] of [["Ann", "Ann"], [" B", "Ann B"], [" C", "Ann B C"]]) {
        await page.focus('[data-answer="owner"]');
        await page.keyboard.press("End");
        await page.keyboard.type(text);
        await page.evaluate(() => (document.activeElement as HTMLElement).blur());
        await page.waitForFunction((value) => (document.querySelector('[data-answer="owner"]') as HTMLTextAreaElement).defaultValue === value, {}, saved);
      }
      await new Promise((resolve) => setTimeout(resolve, 2500));
      expect(await page.evaluate(() => (window as any).swaps.count)).toBe(0);
      expect(await page.$eval('[data-saved="owner"]', (node) => node.textContent)).toBe("Saved");

      // Going back to a state this page saved before is a change like any other.
      const now = await readFile(file, "utf8");
      await writeFile(file, now.replace("owner: Ann B C", "owner: Ann B"));
      await page.waitForFunction(() => (document.querySelector('[data-answer="owner"]') as HTMLTextAreaElement).value === "Ann B");
    });
  }, 25000);

  test("sections fill in out of order without moving the reader, and approval waits for all", async () => {
    const text = (n: number) => Array.from({ length: 6 }, (_, i) => `Paragraph ${n}.${i} with enough words to take up some room on the page.`).join("\n\n");
    const filler = (n: number) => `## Ready ${n}\n\n${text(n)}\n\n${text(n + 10)}`;
    const pending = (n: number) => `<Pending title="Part ${n}" />`;
    const skeleton = `# Long plan\n\n${pending(1)}\n\n${filler(1)}\n\n${pending(2)}\n\n${filler(2)}\n\n${pending(3)}\n`;
    await withPage(async (page, file) => {
      await writeFile(file, skeleton);
      await page.waitForFunction(() => document.querySelectorAll(".muse-pending").length === 3);
      const place = () => page.evaluate(() => [...document.querySelectorAll("h2")].find((node) => node.firstChild?.textContent === "Ready 2")!.getBoundingClientRect().top);
      await page.evaluate(() => [...document.querySelectorAll("h2")].find((node) => node.firstChild?.textContent === "Ready 2")!.scrollIntoView({ behavior: "instant" }));
      const before = await place();
      for (const [done, n] of [3, 1, 2].entries()) {
        expect(await page.$eval("[data-blockers]", (node) => node.textContent)).toContain(`Not written yet: Part ${n}`);
        expect(await page.$eval("[data-approve]", (node) => (node as HTMLButtonElement).disabled)).toBe(true);
        await writeFile(file, (await readFile(file, "utf8")).replace(pending(n), `## Part ${n}\n\n${text(n + 20)}`));
        await page.waitForFunction((left) => document.querySelectorAll(".muse-pending").length === left, {}, 2 - done);
        expect(Math.abs((await place()) - before)).toBeLessThanOrEqual(2);
      }
      expect(await page.$$eval("h2", (nodes) => nodes.map((node) => node.firstChild!.textContent).filter((title) => /^(Part|Ready)/.test(title!)))).toEqual(["Part 1", "Ready 1", "Part 2", "Ready 2", "Part 3"]);
      await page.waitForFunction(() => !(document.querySelector("[data-approve]") as HTMLButtonElement).disabled);
    });
  }, 25000);

  test("text for a question that was removed moves to the comment box", async () => {
    await withPage(async (page, file) => {
      await page.type('[data-answer="owner"]', "Ann");
      await writeFile(file, source(sections(), "deadline | When is it due? | required"));
      await seeText(page, "When is it due?");
      expect(await page.$eval("[data-message]", (node) => (node as HTMLTextAreaElement).value)).toBe("Ann");
      expect(await page.$eval("[data-result]", (node) => node.textContent)).toContain("Your text is in the comment box");
    });
  }, 25000);

  test("a saved comment appears without a reload, and an open reply survives it", async () => {
    await withPage(async (page) => {
      const comment = async (text: string, count: number) => {
        await page.type("[data-message]", text);
        await page.click("[data-comment]");
        await page.waitForFunction((n) => document.querySelectorAll("[data-review-summary]").length === n, {}, count);
      };
      await comment("First", 1);
      expect(await page.$eval("[data-message]", (node) => (node as HTMLTextAreaElement).value)).toBe("");
      await page.type("[data-reply-to]", "Half a reply");
      await comment("Second", 2);
      expect(await page.$$eval("[data-reply-to]", (nodes) => nodes.map((node) => (node as HTMLTextAreaElement).value))).toEqual(["Half a reply", ""]);
      expect(await sameDocument(page)).toBe(true);
    });
  }, 25000);

  test("a file that stops parsing keeps the last good page and says where the error is", async () => {
    await withPage(async (page, file) => {
      const notice = () => page.$eval(".muse-live-notice", (node) => ({ shown: !(node as HTMLElement).hidden, text: node.textContent }));
      await page.type("[data-message]", "Half a comment");
      await writeFile(file, `---\ntitle: P\n---\n\n${source()}\n<Callout tone="note">Open\n`);
      await page.waitForFunction(() => !(document.querySelector(".muse-live-notice") as HTMLElement).hidden);
      expect((await notice()).text).toMatch(/plan\.mdx line 1\d\d, column 1/);
      expect(await page.$$eval("h2", (nodes) => nodes.filter((node) => node.textContent?.startsWith("Section")).length)).toBe(30);
      page.once("dialog", (dialog) => void dialog.accept());
      await page.reload();
      await page.waitForFunction(() => !(document.querySelector(".muse-live-notice") as HTMLElement).hidden);
      await writeFile(file, source(sections((n) => (n === 0 ? "\n\nFixed.\n" : ""))));
      await seeText(page, "Fixed.");
      expect((await notice()).shown).toBe(false);
    });
  }, 25000);

  test("a page that needs new scripts reloads in place with the text kept", async () => {
    await withPage(async (page, file) => {
      await page.type("[data-message]", "Half a comment");
      await page.type('[data-answer="owner"]', "An");
      await page.evaluate(() => [...document.querySelectorAll("h2")].find((node) => node.firstChild?.textContent === "Section 15")!.scrollIntoView({ behavior: "instant" }));
      const before = await top(page, "Section 15");
      await writeFile(file, source(sections()) + "\n<Mermaid caption=\"Flow\" source={`flowchart LR\n  A --> B`} />\n");
      await page.waitForFunction(() => document.querySelector("[data-muse-diagram-root]") && !(window as any).sameDocument);
      await page.waitForFunction(() => (document.querySelector("[data-message]") as HTMLTextAreaElement).value === "Half a comment");
      expect(await page.$eval('[data-answer="owner"]', (node) => (node as HTMLTextAreaElement).value)).toBe("An");
      expect(Math.abs((await top(page, "Section 15")) - before)).toBeLessThanOrEqual(2);
      expect(await page.$eval(".muse-diagram-tools", (node) => (node as HTMLElement).hidden)).toBe(false);
    });
  }, 25000);
});

test("the event stream answers only its own Host and ends with the review", async () => {
  const file = await reviewFile("# Notes\n", "notes.md");
  let reader: ReadableStreamDefaultReader<Uint8Array>;
  await withLiveReview(file, async (url) => {
    expect((await fetch(url + "/events", { headers: { host: "rebind.example.com" } })).status).toBe(404);
    const response = await fetch(url + "/events");
    expect(response.headers.get("content-type")).toBe("text/event-stream");
    expect(response.headers.get("x-frame-options")).toBe("DENY");
    reader = response.body!.getReader() as ReadableStreamDefaultReader<Uint8Array>;
    const next = async () => JSON.parse(new TextDecoder().decode((await reader.read()).value).slice("data: ".length));
    expect(await next()).toEqual({ version: version("# Notes\n"), agent: { listening: expect.any(Boolean), approved: false, sends: [] }, chat: [] });
    await writeFile(file, "# Changed\n");
    expect(await next()).toEqual({ version: version("# Changed\n") });
  });
  for (let ended = false; !ended; ) ended = (await reader!.read()).done;
}, 25000);
