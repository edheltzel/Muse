import { afterEach, describe, expect, spyOn, test } from "bun:test";
import { existsSync } from "node:fs";
import * as fs from "node:fs/promises";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import puppeteer from "puppeteer";

import { handoffPaths, version } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/document-review";
import { parseAgentHandoffMarkdown } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/handoff";
import { createReview } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/review-session";
import { renderPages } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/render-page";
import { extractRoughdraftReviewIndex, validateRoughdraftMarkdown } from "../plugins/Muse/vendor/rfm/src/index";
import { passage, postReview, removeReviewFiles, reviewFile, saveReview, withLiveReview } from "./support/live-review";

const source = `# Launch

A careful launch.

A second passage.

<Ask label="Questions">
owner | Who is on call? | required
backup | Who is the backup? | advisory
</Ask>

<Checklist label="Checks">
tested | Browser verified | required
</Checklist>
`;
const plain = "# Notes\n\nA careful launch.\n\nA second passage.\n";
const executablePath = await puppeteer.executablePath();

afterEach(removeReviewFiles);

const handoffs = async (file: string) => (await readdir(dirname(file))).filter((name) => name.includes("handoff")).sort();
const comment = (selection: string, message: string, extra = {}) => ({ action: "comment" as const, place: passage(selection), message, ...extra });

describe("approval", () => {
  test("waits for required answers, required items and blocking comments, each by name", async () => {
    const file = await reviewFile(source);
    const approve = () => saveReview(file, { action: "approve", message: "" });
    await expect(approve()).rejects.toThrow("Not answered: Who is on call?. Not checked: Browser verified.");
    await saveReview(file, { action: "answer", targetId: "owner", message: "Ann" });
    await expect(approve()).rejects.toThrow("Not checked: Browser verified");
    await saveReview(file, { action: "check", targetId: "tested", message: "true" });
    await saveReview(file, comment("A careful launch.", "Too vague"));
    await expect(approve()).rejects.toThrow("Open comment: Too vague");
    expect(await handoffs(file)).toEqual([]);
    const { items } = await saveReview(file, { action: "resolve", targetId: extractRoughdraftReviewIndex(await readFile(file, "utf8")).items[0].id, message: "" });
    expect(items[0]).toMatchObject({ status: "resolved", owner: null });
    const saved = await approve();
    expect(saved.outcome).toBe("approved");
    expect(await handoffs(file)).toEqual(["agent-handoff.json", "agent-handoff.md"]);
  });

  test("seals the exact file bytes, so a later edit no longer matches", async () => {
    const file = await reviewFile(source.replace("backup | Who is the backup? | advisory\n", ""));
    await saveReview(file, { action: "answer", targetId: "owner", message: "Ann" });
    await saveReview(file, { action: "check", targetId: "tested", message: "true" });
    const { handoff } = await saveReview(file, { action: "approve", message: "" });
    const sealed = JSON.parse(await readFile(handoff!.json, "utf8"));
    const digest = async () => new Bun.CryptoHasher("sha256").update(await Bun.file(file).bytes()).digest("hex");
    expect(sealed).toMatchObject({ status: "approved", planPath: file, answers: { owner: "Ann" }, verification: ["Browser verified"], notes: [] });
    expect(sealed.approvalDigest).toBe(await digest());
    expect(parseAgentHandoffMarkdown(await readFile(handoff!.markdown, "utf8"))).toEqual(sealed);
    await writeFile(file, (await readFile(file, "utf8")) + "\n");
    expect(sealed.approvalDigest).not.toBe(await digest());
  });

  test("is refused while a section is not written", async () => {
    const file = await reviewFile('# Plan\n\n<Pending title="Costs" />\n');
    const before = await readFile(file, "utf8");
    await expect(saveReview(file, { action: "approve", message: "" })).rejects.toThrow("Not written yet: Costs");
    expect(await readFile(file, "utf8")).toBe(before);
  });

  test("collects scope, decisions, checks and risks from the plan's parts", async () => {
    const file = await reviewFile(await readFile(join(import.meta.dir, "fixtures/interactive-plans/minimal-plan/plan.mdx"), "utf8"));
    await saveReview(file, { action: "answer", targetId: "runtime", message: "Bun" });
    await saveReview(file, { action: "check", targetId: "schema", message: "true" });
    const { handoff } = await saveReview(file, { action: "approve", message: "" });
    expect(JSON.parse(await readFile(handoff!.json, "utf8"))).toMatchObject({
      planSlug: "minimal-plan",
      approvedScope: ["Write the plan (done)", "Review it (current)"],
      decisions: ["Plan format: Local MDX", expect.stringMatching(/^Which runtime do we use\? Bun \(not Node\) - Reviewer, /)],
      answers: { runtime: "Bun" },
      verification: ["Schema validates", "Page renders"],
      openRisks: ["Review stalls: Name one reviewer (likelihood Medium, impact High)"],
    });
  });

  test("with open notes copies them into the handoff", async () => {
    const file = await reviewFile(plain, "notes.md");
    await saveReview(file, comment("A careful launch.", "Shorten this", { intent: "nitpick", blocks: false }));
    const saved = await saveReview(file, { action: "approve", message: "Go ahead" });
    expect(saved.outcome).toBe("approved_with_notes");
    expect(await handoffs(file)).toEqual(["notes.agent-handoff.json", "notes.agent-handoff.md"]);
    expect(JSON.parse(await readFile(saved.handoff!.json, "utf8")).notes.sort()).toEqual(["issue: Go ahead", 'nitpick on "A careful launch.": Shorten this']);
    expect(await readFile(saved.handoff!.markdown, "utf8")).toContain("## Notes");
    expect(validateRoughdraftMarkdown(saved.text).errors).toEqual([]);
  });

  test("keeps separate handoffs for two files in one folder", async () => {
    const plan = await reviewFile(plain, "plan.md");
    const other = join(dirname(plan), "other.md");
    await writeFile(other, plain);
    await saveReview(plan, { action: "approve", message: "" });
    await saveReview(other, { action: "approve", message: "" });
    expect(await handoffs(plan)).toEqual(["agent-handoff.json", "agent-handoff.md", "other.agent-handoff.json", "other.agent-handoff.md"]);
    for (const name of ["agent-handoff.json", "other.agent-handoff.json"]) {
      const { planPath } = JSON.parse(await readFile(join(dirname(plan), name), "utf8"));
      expect(basename(planPath)).toBe(name.startsWith("other") ? "other.md" : "plan.md");
    }
  });

  for (const name of ["agent-handoff.json", "agent-handoff.md"]) {
    test(`changes nothing when ${name} is a folder`, async () => {
      const file = await reviewFile(plain, "plan.md");
      await mkdir(join(dirname(file), name));
      await expect(saveReview(file, { action: "approve", message: "Go" })).rejects.toThrow("is a folder");
      expect(await handoffs(file)).toEqual([name]);
      expect(await readFile(file, "utf8")).toBe(plain);
    });
  }

  for (const before of [undefined, "earlier approval"]) {
    test(`${before ? "restores the earlier handoff" : "leaves no handoff"} when the second file cannot be written`, async () => {
      const file = await reviewFile(plain, "plan.md");
      const paths = handoffPaths(file);
      if (before) for (const path of Object.values(paths)) await writeFile(path, before);
      const rename = fs.rename;
      let failed = false;
      const spy = spyOn(fs, "rename").mockImplementation(async (from, to) => {
        if (to === paths.markdown && !failed) {
          failed = true;
          throw new Error("disk full");
        }
        return rename(from, to);
      });
      try {
        await expect(saveReview(file, { action: "approve", message: "" })).rejects.toThrow("disk full");
      } finally {
        spy.mockRestore();
      }
      expect(await handoffs(file)).toEqual(before ? ["agent-handoff.json", "agent-handoff.md"] : []);
      if (before) for (const path of Object.values(paths)) expect(await readFile(path, "utf8")).toBe(before);
    });
  }

  const board = (slug: string) => `---\nslug: ${slug}\nstatus: review\n---\n\n# Plan\n`;
  test("a failed approval leaves no document that calls itself approved", async () => {
    const file = await reviewFile(board("plan"), "plan.md");
    const paths = handoffPaths(file);
    const rename = fs.rename;
    // The second handoff can never be written, also not while the approval is taken back.
    await writeFile(paths.markdown, "locked");
    const spy = spyOn(fs, "rename").mockImplementation(async (from, to) => {
      if (to === paths.markdown) throw new Error("disk full");
      return rename(from, to);
    });
    try {
      await expect(saveReview(file, { action: "approve", message: "" })).rejects.toThrow("disk full");
    } finally {
      spy.mockRestore();
    }
    await fs.rm(paths.markdown);
    expect(await readFile(file, "utf8")).toBe(board("plan"));
    expect(await handoffs(file)).toEqual([]);

    const invalid = await reviewFile(board('" "'), "plan.md");
    await expect(saveReview(invalid, { action: "approve", message: "" })).rejects.toThrow();
    expect(await readFile(invalid, "utf8")).toBe(board('" "'));
    expect((await readdir(dirname(invalid))).filter((name) => name !== ".muse-review.lock")).toEqual(["plan.md"]);
  });

  test("an answer or a tick does not carry over to other words", async () => {
    const parts = (prompt: string, item: string, options = "Yes; No") => `# P\n\n<Ask label="Q">\nrelease | ${prompt} | required | ${options}\n</Ask>\n\n<Checklist label="C">\ntested | ${item} | required\n</Checklist>\n`;
    const file = await reviewFile(parts("Deploy to staging?", "Tested on staging"));
    await saveReview(file, { action: "answer", targetId: "release", message: "Yes" });
    const { text, readiness } = await saveReview(file, { action: "check", targetId: "tested", message: "true" });
    expect(readiness.blockers).toEqual([]);
    const later = text.replaceAll("staging? |", "production? |").replace("tested | Tested on staging", "tested | Tested on production");
    await writeFile(file, later);
    await expect(saveReview(file, { action: "approve", message: "" })).rejects.toThrow("Not answered: Deploy to production?. Not checked: Tested on production");
    const { staticExport, content } = await renderPages({ source: later, format: "mdx" });
    expect(staticExport).toContain("The question or its options changed after this answer: Yes");
    expect(content).not.toContain("muse-decisions-title");
    // A page that still shows the old words cannot answer the new ones.
    await expect(saveReview(file, { action: "answer", targetId: "release", message: "Yes", asked: "Deploy to staging? (Yes; No)" })).rejects.toThrow("It now reads: Deploy to production? (Yes; No)");
    await expect(saveReview(file, { action: "check", targetId: "tested", message: "true", asked: "Tested on staging" })).rejects.toThrow("It now reads");
    await saveReview(file, { action: "answer", targetId: "release", message: "Yes", asked: "Deploy to production? (Yes; No)" });
    // An option nobody was offered must not be recorded as turned down.
    await writeFile(file, (await readFile(file, "utf8")).replace("Yes; No", "Yes; No; Only on Monday"));
    await expect(saveReview(file, { action: "approve", message: "" })).rejects.toThrow("Not answered: Deploy to production?");
    await writeFile(file, (await readFile(file, "utf8")).replace("; Only on Monday", ""));
    await saveReview(file, { action: "check", targetId: "tested", message: "true" });
    const { handoff } = await saveReview(file, { action: "approve", message: "" });
    expect(JSON.parse(await readFile(handoff!.json, "utf8")).answers).toEqual({ release: "Yes" });
  });

  test("an answer or tick that does not say what it was given to does not count", async () => {
    const file = await reviewFile(`${source}\n---\nanswers:\n  owner: Ann\nchecklist:\n  tested: true\n`);
    await expect(saveReview(file, { action: "approve", message: "" })).rejects.toThrow("Not answered: Who is on call?. Not checked: Browser verified");
  });

  test("a change after the approval opens the review again, and repeating an answer changes nothing", async () => {
    const file = await reviewFile("---\nstatus: review\n---\n\n# P\n\n<Ask label=\"Q\">\nway | Which? | required | A; B\n</Ask>\n");
    await saveReview(file, { action: "answer", targetId: "way", message: "A" });
    const { text } = await saveReview(file, { action: "approve", message: "" });
    expect((await saveReview(file, { action: "answer", targetId: "way", message: "A" })).text).toBe(text);

    const live = await reviewFile(plain, "plan.md");
    const hooks = { send: () => {}, agent: () => ({ listening: false, sends: [] }), say: () => { throw new Error("no chat"); }, messages: () => [] };
    const review = await createReview(live, dirname(live), hooks);
    const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: (request, host) => review.fetch(request, host) });
    try {
      const url = `http://127.0.0.1:${server.port}${review.path}`;
      expect((await postReview(url, { action: "approve", message: "", version: version(plain) })).status).toBe(200);
      expect(review.live).toBe(false);
      expect((await postReview(url, { action: "comment", message: "x", version: version(plain) })).status).toBe(410);
      await writeFile(live, plain + "\nMore.\n");
      for (let i = 0; i < 100 && !review.live; i += 1) await Bun.sleep(50);
      expect(review.live).toBe(true);
      expect((await postReview(url, { action: "comment", message: "Why more?", version: version(plain + "\nMore.\n") })).status).toBe(200);
    } finally {
      review.close();
      await server.stop(true);
    }
  }, 15000);

  test("a change that breaks the page opens the review again too", async () => {
    const live = await reviewFile(plain);
    const hooks = { send: () => {}, agent: () => ({ listening: false, sends: [] }), say: () => { throw new Error("no chat"); }, messages: () => [] };
    const review = await createReview(live, dirname(live), hooks);
    const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: (request, host) => review.fetch(request, host) });
    try {
      expect((await postReview(`http://127.0.0.1:${server.port}${review.path}`, { action: "approve", message: "", version: version(plain) })).status).toBe(200);
      await writeFile(live, "<Callout>\n");
      for (let i = 0; i < 100 && !review.live; i += 1) await Bun.sleep(50);
      expect(review.live).toBe(true);
    } finally {
      review.close();
      await server.stop(true);
    }
  }, 15000);

  test("a stale version cannot approve", async () => {
    const file = await reviewFile(plain, "plan.md");
    await withLiveReview(file, async (url) => {
      await writeFile(file, plain + "\nNew.\n");
      expect((await postReview(url, { action: "approve", message: "", version: version(plain) })).status).toBe(409);
      expect(await handoffs(file)).toEqual([]);
    });
  }, 25000);
});

describe("comments", () => {
  test("block unless switched off, and the switch works both ways", async () => {
    const file = await reviewFile(plain, "plan.md");
    const first = await saveReview(file, comment("A careful launch.", "Why?", { intent: "question" }));
    const [{ id }] = first.items;
    expect(first.items[0]).toMatchObject({ anchor: "A careful launch.", intent: "question", blocks: true, requiredAction: "answer_without_editing", status: "open", owner: "agent", text: "Why?" });
    const off = await saveReview(file, { action: "block", targetId: id, message: "", blocks: false });
    expect(off.items[0]).toMatchObject({ blocks: false, intent: "question" });
    expect(off.readiness).toEqual({ blockers: [], notes: 1 });
    const on = await saveReview(file, { action: "block", targetId: id, message: "", blocks: true });
    expect(on.readiness.blockers).toEqual(["Open comment: Why?"]);
  });

  test("written elsewhere block by default, and a reply by someone else hands them back", async () => {
    const mark = '{==A careful launch.==}{>>Why?<<}{id="c1" by="ed" at="2026-12-29T09:00:00Z"}{>>Because.<<}{id="c2" re="c1" by="AI" at="2026-12-29T09:01:00Z"}';
    const file = await reviewFile(plain.replace("A careful launch.", mark), "plan.md");
    const { items } = await saveReview(file, { action: "done", message: "" });
    expect(items).toMatchObject([{ id: "c1", intent: "issue", blocks: true, owner: "reviewer", replies: [{ author: "AI", text: "Because." }] }]);
  });

  test("suggestions carry the replacement", async () => {
    const file = await reviewFile(plain, "plan.md");
    const { items } = await saveReview(file, { action: "suggest", place: passage("A careful launch."), message: "A phased launch." });
    expect(items[0]).toMatchObject({ intent: "suggestion", anchor: "A careful launch.", replacement: "A phased launch.", requiredAction: "apply_or_decline" });
  });

  test("an unknown kind or target is refused", async () => {
    const file = await reviewFile(plain, "plan.md");
    await expect(saveReview(file, comment("A careful launch.", "x", { intent: "rant" }))).rejects.toThrow("Unknown kind");
    await expect(saveReview(file, { action: "block", targetId: "c9", message: "", blocks: false })).rejects.toThrow("not a review comment");
  });
});

describe("the event muse open returns", () => {
  test("Done Reviewing asks for changes only when a blocking comment is open, and never writes a handoff", async () => {
    for (const [blocks, outcome] of [[true, "changes_requested"], [false, undefined]] as const) {
      const file = await reviewFile(plain, "plan.md");
      const event = await withLiveReview(file, async (url) => {
        expect((await postReview(url, { ...comment("A careful launch.", "Hm"), blocks, version: version(plain) })).status).toBe(200);
      });
      expect(event).toMatchObject({ type: "review.completed", path: expect.stringContaining("plan.md"), summary: { comments: 1 } });
      expect(event.outcome).toBe(outcome);
      expect(event.items).toHaveLength(1);
      expect(await handoffs(file)).toEqual([]);
    }
  }, 25000);

  test.skipIf(!process.env.CI && !existsSync(executablePath))("a reviewer approves in the page once nothing blocks", async () => {
    const file = await reviewFile(source);
    const event = await withLiveReview(file, async (url) => {
      const browser = await puppeteer.launch({ executablePath, args: process.env.CI ? ["--no-sandbox"] : [] });
      try {
        const page = await browser.newPage();
        page.setDefaultTimeout(4000);
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(String(error)));
        await page.goto(url);
        const button = () => page.$eval("[data-approve]", (node) => ({ text: node.textContent, disabled: (node as HTMLButtonElement).disabled }));
        const blockers = () => page.$$eval("[data-blockers] li", (rows) => rows.map((row) => row.textContent));
        const waitBlockers = (count: number) => page.waitForFunction((n) => document.querySelectorAll("[data-blockers] li").length === n, {}, count);
        expect(await blockers()).toEqual(["Not answered: Who is on call?", "Not checked: Browser verified"]);
        expect((await button()).disabled).toBe(true);
        await page.type('[data-answer="owner"]', "Ann");
        await page.click('[data-check="tested"]');
        await waitBlockers(0);
        expect(await button()).toEqual({ text: "Approve", disabled: false });

        await page.type("[data-message]", "Shorten it");
        await page.select("[data-intent]", "issue");
        await page.click("[data-comment]");
        await waitBlockers(1);
        expect(await blockers()).toEqual(["Open comment: Shorten it"]);
        await page.click("[data-review-summary] [data-block]");
        await waitBlockers(0);
        expect(await button()).toEqual({ text: "Approve with notes", disabled: false });
        await page.focus("[data-approve]");
        await page.keyboard.press("Enter");
        await page.waitForFunction(() => document.querySelector("[data-result]")?.textContent?.startsWith("Approved."));
        expect(errors).toEqual([]);
      } finally {
        await browser.close();
      }
    });
    expect(event.outcome).toBe("approved_with_notes");
    expect(event.handoff.json).toEndWith("agent-handoff.json");
    expect(await handoffs(file)).toEqual(["agent-handoff.json", "agent-handoff.md"]);
  }, 25000);
});
