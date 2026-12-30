import { afterEach, describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, rename, rm, stat, symlink, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import puppeteer, { type Page } from "puppeteer";

import { listVersions, readVersion, restoreVersion, saveVersion } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/revisions";
import { passage, removeReviewFiles, reviewFile, saveReview, withLiveReview } from "./support/live-review";
import { withHome } from "./support/muse-command";

afterEach(removeReviewFiles);
const executablePath = await puppeteer.executablePath();
const by = { author: "Ann", summary: "x" };
const texts = async (file: string) => Promise.all((await listVersions(file)).map(async ({ number }) => (await readVersion(file, number)).text));
const strays = async (file: string) => (await readdir(dirname(file))).filter((name) => name.startsWith(".muse-") && name !== ".muse-review" && name !== ".muse-review.lock");

describe("versions", () => {
  test("a restore, and a restore of the restore, only ever add versions", async () => {
    const file = await reviewFile("one\n", "plan.md");
    await saveVersion(file, "one\n", { author: "Ann", summary: "First", note: "Start" });
    await writeFile(file, "two\n");
    const { saved, restored } = await restoreVersion(file, 1, "Bo");
    expect([saved.number, restored.number, await readFile(file, "utf8")]).toEqual([2, 3, "one\n"]);
    await restoreVersion(file, 2, "Bo");
    expect(await readFile(file, "utf8")).toBe("two\n");
    expect(await texts(file)).toEqual(["one\n", "two\n", "one\n", "one\n", "two\n"]);
    expect((await listVersions(file)).map(({ author, summary, note }) => [author, summary, note])).toEqual([
      ["Ann", "First", "Start"], ["Bo", "Before restoring version 1", undefined], ["Bo", "Restored version 1", undefined],
      ["Bo", "Before restoring version 2", undefined], ["Bo", "Restored version 2", undefined],
    ]);
    expect(await readFile(join(dirname(file), ".muse-review/.gitignore"), "utf8")).toBe("*\n");
  });

  test("a crash between saving and writing leaves the file and the saved version", async () => {
    const file = await reviewFile("two\n", "plan.md");
    await saveVersion(file, "one\n", by);
    await expect(restoreVersion(file, 1, "Bo", () => Promise.reject(new Error("crash")))).rejects.toThrow("crash");
    expect(await readFile(file, "utf8")).toBe("two\n");
    expect(await texts(file)).toEqual(["one\n", "two\n"]);
    expect(await strays(file)).toEqual([]);
    await restoreVersion(file, 1, "Bo");
    expect(await readFile(file, "utf8")).toBe("one\n");
  });

  test("a file that changes during a restore is not overwritten", async () => {
    const file = await reviewFile("two\n", "plan.md");
    await saveVersion(file, "one\n", by);
    const change = async () => {
      await writeFile(file + ".tmp", "newer\n");
      await rename(file + ".tmp", file);
    };
    await expect(restoreVersion(file, 1, "Bo", change)).rejects.toThrow("Nothing was written");
    expect(await readFile(file, "utf8")).toBe("newer\n");
    expect(await strays(file)).toEqual([]);
  });

  test("two writers at once never share or lose a number", async () => {
    const file = await reviewFile("x\n", "plan.md");
    const saved = await Promise.all(Array.from({ length: 12 }, (_, i) => saveVersion(file, `text ${i}\n`, by)));
    expect(saved.map(({ number }) => number).sort((a, b) => a - b)).toEqual(Array.from({ length: 12 }, (_, i) => i + 1));
    expect((await texts(file)).sort()).toEqual(Array.from({ length: 12 }, (_, i) => `text ${i}\n`).sort());
  });

  test("Done Reviewing and Approve each save one, and a folder that cannot hold them does not stop the review", async () => {
    const file = await reviewFile("# Plan\n");
    await saveReview(file, { action: "comment", message: "Later", blocks: false });
    await saveReview(file, { action: "done", message: "" });
    const { text } = await saveReview(file, { action: "approve", message: "" });
    expect((await listVersions(file)).map(({ summary, author }) => [summary, author])).toEqual([["Review sent", "Reviewer"], ["Approved", "Reviewer"]]);
    expect((await readVersion(file, 2)).text).toBe(text);

    const blocked = await reviewFile("# Plan\n");
    await writeFile(join(dirname(blocked), ".muse-review"), "a file");
    expect(await saveReview(blocked, { action: "approve", message: "" })).toMatchObject({ outcome: "approved", warning: expect.stringContaining("could not save a version") });
  });

  test("versions are as private as the document may be", async () => {
    const file = await reviewFile("secret\n", "plan.md");
    await saveVersion(file, "secret\n", by);
    const mode = async (...path: string[]) => (await stat(join(dirname(file), ...path))).mode & 0o777;
    expect([await mode(".muse-review"), await mode(".muse-review", "plan.md"), await mode(".muse-review", "plan.md", "1.json")]).toEqual([0o700, 0o700, 0o600]);
  });

  test("a linked folder is refused", async () => {
    const file = await reviewFile("x\n", "plan.md");
    const elsewhere = join(dirname(file), "elsewhere");
    await mkdir(elsewhere);
    await symlink(elsewhere, join(dirname(file), ".muse-review"));
    await expect(saveVersion(file, "x\n", by)).rejects.toThrow("must be a plain folder");
    expect(await readdir(elsewhere)).toEqual([]);
    await rm(elsewhere, { recursive: true });
  });

  test("the commands save, list and restore", async () => {
    const file = await reviewFile("one\n", "plan.md");
    await withHome(async ({ muse }) => {
      expect((await muse("versions", file)).out).toBe("No versions yet");
      expect((await muse("checkpoint", file, "--summary", "Before the rewrite", "--note", "Agreed text", "--author", "Pi", "--json")).json()).toMatchObject({ number: 1, author: "Pi", note: "Agreed text" });
      await writeFile(file, "two\n");
      expect((await muse("restore", file, "1")).out).toBe("Restored version 1 as version 3. What was there before is version 2.");
      expect((await muse("versions", file, "--json")).json().versions).toHaveLength(3);
      for (const [args, message] of [[["restore", file, "9"], "no version 9"], [["restore", file, "0"], "Usage"], [["checkpoint", file], "Usage"], [["restore", file], "Usage"]] as const) {
        const result = await muse(...args);
        expect([args[2], result.code, result.err.includes(message)]).toEqual([args[2], 1, true]);
      }
      expect(await readFile(file, "utf8")).toBe("one\n");
    });
  }, 30000);
});

describe.skipIf(!process.env.CI && !existsSync(executablePath))("two people save at once", () => {
  const source = '# Plan\n\nWe launch in August with a small team.\n\n<Ask label="Open">\nowner | Who is on call? | required\n</Ask>\n';
  async function withPage(run: (page: Page, file: string) => Promise<void>) {
    const file = await reviewFile(source);
    await withLiveReview(file, async (url) => {
      const browser = await puppeteer.launch({ executablePath, args: process.env.CI ? ["--no-sandbox"] : [] });
      try {
        const page = await browser.newPage();
        page.setDefaultTimeout(5000);
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(String(error)));
        page.on("dialog", (dialog) => void dialog.accept());
        await page.goto(url);
        await run(page, file);
        expect(errors).toEqual([]);
      } finally {
        await browser.close();
      }
    });
  }
  /** Saves for the other person at the moment the page sends its own save, before the page can hear of it. */
  async function race(page: Page, change: () => Promise<void>) {
    let done = false;
    await page.setRequestInterception(true);
    page.on("request", async (request) => {
      if (!done && request.method() === "POST") {
        done = true;
        await change();
      }
      await request.continue();
    });
  }

  test("a comment goes on top of the other change", async () => {
    await withPage(async (page, file) => {
      await race(page, async () => writeFile(file, source.replace("# Plan", "# Plan B")));
      await page.type("[data-message]", "Mine");
      await page.click("[data-comment]");
      await page.waitForSelector("[data-review-summary]");
      const text = await readFile(file, "utf8");
      expect(text).toContain("# Plan B");
      expect(text).toContain("Mine");
    });
  }, 25000);

  test("the same answer shows both texts and lets the reader choose", async () => {
    for (const [button, expected] of [["Keep mine", "Ann"], ["Take theirs", "Bob"]]) {
      await withPage(async (page, file) => {
        await race(page, async () => void (await saveReview(file, { action: "answer", targetId: "owner", message: "Bob" })));
        await page.type('[data-answer="owner"]', "Ann");
        await page.keyboard.press("Tab");
        await page.waitForFunction(() => document.querySelector('[data-saved="owner"] .muse-conflict'));
        expect(await page.$$eval("[data-saved=\"owner\"] .muse-conflict p", (nodes) => nodes.map((node) => node.textContent))).toEqual(["Ann", "Bob"]);
        expect(await readFile(file, "utf8")).toContain("owner: Bob");
        await page.evaluate((label) => ([...document.querySelectorAll('[data-saved="owner"] button')].find((node) => node.textContent === label) as HTMLElement).click(), button);
        await page.waitForFunction((value) => (document.querySelector('[data-answer="owner"]') as HTMLTextAreaElement).value === value && !document.querySelector('[data-saved="owner"] .muse-conflict'), {}, expected);
        await page.waitForFunction(() => (document.querySelector('[data-answer="owner"]') as HTMLTextAreaElement).value === (document.querySelector('[data-answer="owner"]') as HTMLTextAreaElement).defaultValue);
        expect(await readFile(file, "utf8")).toContain(`owner: ${expected}`);
      });
    }
  }, 40000);

  test("a comment on text that changed shows both and can move to the new text", async () => {
    await withPage(async (page, file) => {
      await race(page, async () => writeFile(file, source.replace("August with a small", "September with a small")));
      await page.evaluate(() => getSelection()!.selectAllChildren(document.querySelector("article p")!));
      await page.waitForFunction(() => document.querySelector(".muse-passage:popover-open"));
      await page.type("[data-passage-message]", "Too soon");
      await page.click("[data-passage-comment]");
      await page.waitForFunction(() => !(document.querySelector("[data-conflict]") as HTMLElement).hidden);
      expect(await page.$$eval("[data-conflict-before], [data-conflict-now]", (nodes) => nodes.map((node) => node.textContent))).toEqual(["We launch in August with a small team.", "We launch in September with a small team."]);
      expect(await page.$eval("[data-passage-message]", (node) => (node as HTMLTextAreaElement).value)).toBe("Too soon");
      await page.click("[data-conflict-move]");
      await page.click("[data-passage-comment]");
      await page.waitForSelector("[data-review-summary]");
      expect(await readFile(file, "utf8")).toContain("{==We launch in September with a small team.==}{>>Too soon<<}");
    });
  }, 25000);

  test("an approval of a document that just changed is not sent", async () => {
    await withPage(async (page, file) => {
      await saveReview(file, { action: "answer", targetId: "owner", message: "Ann" });
      await page.waitForFunction(() => !(document.querySelector("[data-approve]") as HTMLButtonElement).disabled);
      await race(page, async () => writeFile(file, (await readFile(file, "utf8")).replace("August", "May")));
      await page.click("[data-approve]");
      await page.waitForFunction(() => document.querySelector("[data-result]")!.textContent!.includes("Nothing was sent"));
      await page.waitForFunction(() => document.querySelector("article")!.textContent!.includes("May"));
      expect(existsSync(join(dirname(file), "agent-handoff.json"))).toBe(false);
      await page.click("[data-approve]");
      await page.waitForFunction(() => document.querySelector("[data-result]")!.textContent!.startsWith("Approved."));
    });
  }, 25000);
});

test("a passage is still found when only other text changed", async () => {
  const file = await reviewFile("A.\n\nB.\n", "plan.md");
  await writeFile(file, "New.\n\nA.\n\nB.\n");
  expect((await saveReview(file, { action: "comment", message: "x", place: passage("B.") })).text).toContain("{==B.==}");
});
