import { afterEach, describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import puppeteer from "puppeteer";

import { changeThread } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/agent-commands";
import { readReviewData } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/review-data";
import { splitReviewEndmatter } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/review-layer";
import { renderPages } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/render-page";
import { extractRoughdraftReviewIndex, validateRoughdraftMarkdown } from "../plugins/Muse/vendor/rfm/src/index";
import { passage, removeReviewFiles, reviewFile, saveReview, withLiveReview } from "./support/live-review";
import { withHome } from "./support/muse-command";

afterEach(removeReviewFiles);

const executablePath = await puppeteer.executablePath();
const source = "# Plan\n\nWe launch in **August**, see `launch.md`.\n\nThe team is ready.\n";
const ask = `# Plan

<Ask label="Open questions">
rollout | Which rollout? | required | One region first; All regions; By invitation
owner | Who is on call? | advisory
</Ask>
`;

/** The document as a reader sees it, without marks and review data. */
function plain(text: string): string {
  return splitReviewEndmatter(text).body
    .replace(/\{==([\s\S]*?)==\}/g, "$1")
    .replace(/\{>>[\s\S]*?<<\}/g, "")
    .replace(/\{(?:id|re)="[^}]*\}/g, "")
    .trim();
}
const summaryOf = async (text: string, name = "plan.mdx") => {
  const { staticExport } = await renderPages({ source: text, format: name.endsWith("x") ? "mdx" : "md" });
  return staticExport.slice(staticExport.indexOf('id="muse-review-summary"'));
};

describe("a question", () => {
  for (const name of ["plan.md", "plan.mdx"]) {
    test(`${name}: is asked, answered and resolved without a change to the text`, async () => {
      const file = await reviewFile(source, name);
      const asked = await saveReview(file, { action: "comment", intent: "question", message: "Why August?", place: passage("August", "We launch in August, see launch.md.") });
      const [{ id }] = asked.items;
      expect(asked.items[0]).toMatchObject({ requiredAction: "answer_without_editing", answered: false, owner: "agent" });
      expect(await summaryOf(asked.text, name)).toContain("<h3>Questions without an answer</h3>");

      const answered = await changeThread({ action: "reply", path: file, id, message: "The contract ends in July.", author: "Claude" });
      expect(answered.item).toMatchObject({ answered: true, owner: "reviewer" });
      const summary = await summaryOf(await readFile(file, "utf8"), name);
      expect(summary).toContain("<h3>Answered questions</h3>");
      expect(summary).not.toContain("Questions without an answer");

      const resolved = await changeThread({ action: "resolve", path: file, id, message: "Answered\nin the thread.", author: "Claude" });
      expect(resolved.item).toMatchObject({ status: "resolved", resolution: { by: "Claude", note: "Answered in the thread." } });
      const text = await readFile(file, "utf8");
      expect(await summaryOf(text, name)).toMatch(/Resolved by Claude, \d{4}-\d{2}-\d{2} \d{2}:\d{2}: Answered in the thread\./);
      expect(plain(text)).toBe(plain(source));
      expect(validateRoughdraftMarkdown(text).errors).toEqual([]);
      expect(extractRoughdraftReviewIndex(text).items.find((item) => item.kind === "reply")?.text).toBe("The contract ends in July.");
    });
  }

  test("a reply by the person who asked is no answer", async () => {
    const file = await reviewFile(source);
    const { items: [{ id }] } = await saveReview(file, { action: "comment", intent: "question", message: "Why?" });
    const { items } = await saveReview(file, { action: "reply", targetId: id, message: "Anyone?" });
    expect(items[0].answered).toBe(false);
    expect((await saveReview(file, { action: "comment", message: "An issue" })).items[1]).not.toHaveProperty("answered");
  });

  test("the resolve command takes a note, and marks in a note are refused", async () => {
    const file = await reviewFile(source);
    const { items: [{ id }], text } = await saveReview(file, { action: "comment", message: "x" });
    await withHome(async ({ muse }) => {
      expect((await muse("resolve", file, id, "--note", "a {>>b<<}")).err).toContain("without review marks");
      expect(await readFile(file, "utf8")).toBe(text);
      expect((await muse("reply", file, id, "--message", "x", "--note", "y")).err).toContain("Usage");
      expect((await muse("resolve", file, id, "--note", "Done in 4f2a", "--author", "Pi", "--json")).json().item.resolution).toMatchObject({ by: "Pi", note: "Done in 4f2a" });
    });
  }, 20000);
});

describe("the record of decisions", () => {
  test("holds the choice, what was not chosen, who, when and why", async () => {
    const file = await reviewFile(ask);
    await expect(saveReview(file, { action: "why", targetId: "rollout", message: "Too early" })).rejects.toThrow("Answer the question first");
    await saveReview(file, { action: "answer", targetId: "owner", message: "Ann" });
    await Bun.sleep(5);
    await saveReview(file, { action: "answer", targetId: "rollout", message: "One region first" });
    const { text } = await saveReview(file, { action: "why", targetId: "rollout", message: "Easy to <undo>" });
    expect(readReviewData(text).decisions.rollout).toEqual({ by: "Reviewer", at: expect.stringMatching(/^\d{4}-.*Z$/), why: "Easy to <undo>", asked: expect.stringMatching(/^Which rollout\? \(One region first; /) });
    const { content } = await renderPages({ source: text, format: "mdx" });
    const log = content.slice(content.indexOf('id="muse-decisions-title"'));
    expect(log).toContain("Which rollout? <strong>One region first</strong>");
    expect(log).toContain("Not chosen: All regions; By invitation");
    expect(log).toContain("Why: Easy to &lt;undo&gt;");
    expect(log.indexOf("Who is on call?")).toBeLessThan(log.indexOf("Which rollout?"));

    const approved = await saveReview(file, { action: "approve", message: "" });
    const handoff = JSON.parse(await readFile(approved.handoff!.json, "utf8"));
    expect(handoff.decisions[1]).toMatch(/^Which rollout\? One region first \(not All regions, By invitation\), because: Easy to <undo> - Reviewer, \d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
  });

  test("a new answer gets a new date and drops the old reason; the same answer changes nothing", async () => {
    const file = await reviewFile(ask);
    await saveReview(file, { action: "answer", targetId: "rollout", message: "One region first" });
    const { text } = await saveReview(file, { action: "why", targetId: "rollout", message: "Safe" });
    expect((await saveReview(file, { action: "answer", targetId: "rollout", message: "One region first" })).text).toBe(text);
    await Bun.sleep(5);
    const next = readReviewData((await saveReview(file, { action: "answer", targetId: "rollout", message: "All regions" })).text);
    expect(next.decisions.rollout.why).toBeUndefined();
    expect(next.decisions.rollout.at > readReviewData(text).decisions.rollout.at).toBe(true);
    const cleared = await saveReview(await reviewFile(text), { action: "answer", targetId: "rollout", message: "" });
    expect(cleared.text).not.toContain("decisions:");
  });

  test.skipIf(!process.env.CI && !existsSync(executablePath))("appears on the page after an answer, and a resolve can carry a note", async () => {
    const file = await reviewFile(ask);
    await withLiveReview(file, async (url) => {
      const browser = await puppeteer.launch({ executablePath, args: process.env.CI ? ["--no-sandbox"] : [] });
      try {
        const page = await browser.newPage();
        page.setDefaultTimeout(5000);
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(String(error)));
        await page.goto(url);
        const log = (text: string) => page.waitForFunction((expected) => document.querySelector(".muse-decisions")?.textContent?.includes(expected), {}, text);
        const whyShown = () => page.$eval('[data-why="rollout"]', (node) => node.getClientRects().length > 0);
        expect(await whyShown()).toBe(false);
        await page.focus('[data-answer="rollout"]');
        await page.keyboard.press("Space");
        await log("One region first");
        expect(await whyShown()).toBe(true);
        await page.type('[data-why="rollout"]', "Easy to undo");
        await page.keyboard.press("Tab");
        await log("Why: Easy to undo");
        expect(await page.$eval('[data-saved="rollout"]', (node) => node.textContent)).toBe("Saved");

        await page.click('[data-answer="rollout"][value="All regions"]');
        await log("Which rollout? All regions");
        expect(await page.$eval('[data-why="rollout"]', (node) => (node as HTMLTextAreaElement).value)).toBe("");

        // Pressing Comment saves the answer, and the record that appears must not move the button away.
        await page.type("[data-message]", "Check the date");
        // At the very top of the page the browser does not hold the position by itself.
        await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
        const bottom = await page.$eval("[data-comment]", (node) => node.getBoundingClientRect().bottom);
        await page.setViewport({ width: 800, height: Math.ceil(bottom) + 4 });
        await page.evaluate(() => (document.querySelector('[data-answer="owner"]') as HTMLElement).focus({ preventScroll: true }));
        await page.keyboard.type("Ann");
        await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
        const button = await page.$eval("[data-comment]", (node) => { const { x, y, width, height } = node.getBoundingClientRect(); return { x: x + width / 2, y: y + height / 2 }; });
        expect(await page.evaluate(() => scrollY)).toBe(0);
        await page.mouse.move(button.x, button.y);
        await page.mouse.down();
        await log("Ann");
        await page.mouse.up();
        await page.waitForSelector("[data-review-summary]");
        await page.type("[data-reply-to]", "Checked with legal");
        await page.click("[data-review-summary] [data-resolve]");
        await page.waitForFunction(() => document.querySelector(".muse-review-meaning")?.textContent?.includes("Checked with legal."));
        expect(errors).toEqual([]);
      } finally {
        await browser.close();
      }
    });
  }, 25000);
});
