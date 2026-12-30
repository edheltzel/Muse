import { afterEach, describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import puppeteer, { type Page } from "puppeteer";

import { diffVersions, diffWords } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/revision-diff";
import { saveVersion } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/revisions";
import { passage, removeReviewFiles, reviewFile, saveReview, withLiveReview } from "./support/live-review";
import { withHome } from "./support/muse-command";

afterEach(removeReviewFiles);
const executablePath = await puppeteer.executablePath();
const doc = (...sections: string[]) => "---\ntitle: P\n---\n\n# Plan\n\n" + sections.map((name) => `## ${name.split(":")[0]}\n\n${name.split(":")[1] ?? `Text of ${name}.`}\n`).join("\n");
const short = (before: string, after: string) => diffVersions(before, after, "mdx").map(({ title, status, moved }) => `${title} ${status}${moved ? " moved" : ""}`);

describe("sections", () => {
  test("added, removed, changed and unchanged, each in its place", () => {
    expect(short(doc("A", "B", "C", "D"), doc("A", "New", "C:Other text.", "D"))).toEqual(["Beginning same", "A same", "B removed", "New added", "C changed", "D same"]);
    expect(short(doc("A", "B", "C"), doc("C"))).toEqual(["Beginning same", "A removed", "B removed", "C same"]);
    expect(short(doc("A"), doc("A"))).toEqual(["Beginning same", "A same"]);
  });

  test("a moved section, and one that moved and changed", () => {
    expect(short(doc("A", "B", "C", "D"), doc("B", "C", "D", "A"))).toEqual(["Beginning same", "B same", "C same", "D same", "A same moved"]);
    expect(short(doc("A", "B", "C"), doc("C:New.", "A", "B"))).toEqual(["Beginning same", "C changed moved", "A same", "B same"]);
  });

  test("two sections with one name, and a heading inside a code block", () => {
    expect(short(doc("A:one", "A:two"), doc("A:one", "A:three"))).toEqual(["Beginning same", "A same", "A changed"]);
    expect(short(doc("A:```\n## not a heading\n```"), doc("A:```\n## not a heading!\n```"))).toEqual(["Beginning same", "A changed"]);
  });

  test("details at the top show when they change, but not the status Muse writes", () => {
    const page = (title: string, status: string) => `---\ntitle: ${title}\nstatus: ${status}\n---\n\nText.\n`;
    expect(short(page("Deploy to staging", "review"), page("Deploy to production", "approved"))).toEqual(["Page details changed", "Beginning same"]);
    expect(short(page("A", "review"), page("A", "approved"))).toEqual(["Beginning same"]);
  });

  test("comments are not a change", async () => {
    const file = await reviewFile(doc("A", "B"));
    const before = await readFile(file, "utf8");
    const { text } = await saveReview(file, { action: "comment", message: "Why?", place: passage("Text", "Text of A.") });
    expect(text).not.toBe(before);
    expect(short(before, text)).toEqual(["Beginning same", "A same", "B same"]);
  });

  test("words", () => {
    const joined = (before: string, after: string) => diffWords(before, after).map(({ kind, text }) => (kind === "same" ? text : `[${kind === "added" ? "+" : "-"}${text}]`)).join("");
    expect(joined("We launch in August.", "We launch in May.")).toBe("We launch in [-August][+May].");
    expect(joined("a b c", "a x b c d")).toBe("a [+x ]b c[+ d]");
    expect(joined("", "x")).toBe("[+x]");
    expect(joined("same", "same")).toBe("same");
    for (const [a, b] of [["one two three two", "two one two"], ["ä ö", "ö ä ü"]]) {
      const changes = diffWords(a, b);
      expect(changes.filter(({ kind }) => kind !== "added").map(({ text }) => text).join("")).toBe(a);
      expect(changes.filter(({ kind }) => kind !== "removed").map(({ text }) => text).join("")).toBe(b);
    }
    const big = (word: string) => Array.from({ length: 6000 }, (_, i) => word + i).join(" ");
    const start = performance.now();
    expect(diffWords(big("a"), big("b"))).toHaveLength(2);
    expect(performance.now() - start).toBeLessThan(1000);
  });
});

describe.skipIf(!process.env.CI && !existsSync(executablePath))("on the page", () => {
  async function withPage(file: string, run: (page: Page, url: string) => Promise<void>) {
    await withLiveReview(file, async (url) => {
      const browser = await puppeteer.launch({ executablePath, args: process.env.CI ? ["--no-sandbox"] : [] });
      try {
        const page = await browser.newPage();
        page.setDefaultTimeout(5000);
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(String(error)));
        page.on("dialog", (dialog) => void dialog.accept());
        await page.goto(url);
        await run(page, url);
        expect(errors).toEqual([]);
      } finally {
        await browser.close();
      }
    });
  }
  const count = (page: Page, text: string) => page.waitForFunction((expected) => document.querySelector(".muse-seen-count")!.textContent === expected, {}, text);
  const labels = (page: Page) => page.$$eval(".muse-seen", (nodes) => nodes.map((node) => node.textContent));

  test("a section keeps its seen mark until its own text changes", async () => {
    const file = await reviewFile(doc("A", "B", "C"));
    await withPage(file, async (page) => {
      await count(page, "0 of 3 seen");
      for (const button of (await page.$$(".muse-seen")).slice(0, 2)) await button.click();
      await count(page, "2 of 3 seen");
      await page.reload();
      await count(page, "2 of 3 seen");
      // A comment is not a change of the section.
      await saveReview(file, { action: "comment", message: "Why?", place: passage("Text", "Text of A.") });
      await page.waitForSelector("[data-review-summary]");
      expect(await labels(page)).toEqual(["Seen", "Seen", "Mark as seen"]);
      await writeFile(file, (await readFile(file, "utf8")).replace("Text of B.", "Better text of B."));
      await count(page, "1 of 3 seen");
      expect(await labels(page)).toEqual(["Seen", "Changed since you saw it", "Mark as seen"]);
      await page.click("h2:nth-of-type(2) .muse-seen");
      await count(page, "2 of 3 seen");
      await page.click("h2:nth-of-type(1) .muse-seen");
      await count(page, "1 of 3 seen");
    });
  }, 25000);

  test("compares two versions and shows an old one for reading", async () => {
    const file = await reviewFile(doc("A", "B"));
    await saveVersion(file, doc("A", "B"), { author: "Ann", summary: "First" });
    await saveVersion(file, doc("A:We launch in May.", "C"), { author: "Ann", summary: "Second" });
    await writeFile(file, doc("A:We launch in June.", "C", "<b>"));
    await writeFile(file, doc("A:We launch in June.", "C"));
    await withPage(file, async (page, url) => {
      await page.waitForFunction(() => !(document.querySelector("[data-versions]") as HTMLElement).hidden);
      await page.click("[data-compare]");
      await page.waitForFunction(() => document.querySelector("[data-compare-status]")!.textContent!.startsWith("1 of 3 sections differ."));
      expect(await page.$$eval("[data-compare-result] :is(ins, del)", (nodes) => nodes.map((node) => node.tagName + node.textContent))).toEqual(["DELMay", "INSJune"]);
      await page.select("[data-version-from]", "1");
      await page.select("[data-version-to]", "2");
      await page.click("[data-compare]");
      await page.waitForFunction(() => document.querySelector("[data-compare-status]")!.textContent!.startsWith("3 of 4"));
      expect(await page.$$eval("[data-compare-result] li", (nodes) => nodes.map((node) => node.querySelector("strong")!.textContent + ": " + node.querySelector("p")!.textContent))).toEqual(["A: Changed", "B: Removed", "C: Added"]);

      await page.setViewport({ width: 375, height: 800 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
      await page.type("[data-message]", "Unsent");
      await page.click("[data-show-version]");
      await page.waitForFunction(() => document.querySelector(".muse-old-version")?.textContent?.includes("This is version 1."));
      expect(await page.$eval("article", (node) => node.textContent)).toContain("Text of B.");
      expect(page.url()).toBe(url);
      expect(await page.$eval("#muse-review-panel", (node) => (node as HTMLElement).hidden && node.getClientRects().length === 0)).toBe(true);
      await page.evaluate(() => getSelection()!.selectAllChildren(document.querySelector("article p")!));
      await Bun.sleep(300);
      expect(await page.$(".muse-passage:popover-open")).toBeNull();
      await page.click(".muse-old-version button");
      expect(await page.$eval("article", (node) => node.textContent)).toContain("June");
      expect(await page.$eval("[data-message]", (node) => (node as HTMLTextAreaElement).value)).toBe("Unsent");
    });
  }, 25000);
});

test("the address stays the same after a restart, and wrong versions are refused", async () => {
  await withHome(async ({ muse, write }) => {
    const file = await write("a.md", "# A\n");
    const { err: url } = await muse("open", file, "--no-open", "--no-watch");
    for (const query of ["/compare?from=1&to=now", "/compare?from=../x&to=now", "/version?number=0", "/version"]) {
      const response = await fetch(url + query);
      expect([query, response.status, (await response.text()).includes("There is no version")]).toEqual([query, 400, true]);
    }
    await muse("checkpoint", file, "--summary", "One");
    expect(await (await fetch(url + "/versions")).json()).toHaveLength(1);
    expect((await fetch(url + "/compare", { method: "POST", headers: { origin: new URL(url).origin } })).status).toBe(404);
    await muse("stop");
    const again = await muse("open", file, "--no-open", "--no-watch");
    // Another Muse server on this machine may hold the usual port.
    if (new URL(url).port === "7376") expect(new URL(again.err).port).toBe("7376");
  });
}, 25000);
