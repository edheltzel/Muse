import { afterEach, describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import puppeteer from "puppeteer";

import { openReview } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/open-review";
import { saveFeedback, version, type Feedback } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/document-review";
import { renderPages } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/render-page";
import { renderPlanFolder } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/render";
import { readReviewData } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/review-data";
import { extractRoughdraftReviewIndex, validateRoughdraftMarkdown } from "../plugins/Muse/vendor/rfm/src/index";

const executablePath = await puppeteer.executablePath();
const source = `# Launch

A careful launch.

<StatusBoard label="Status">
Regions live | 1 of 3 | [ok] On track
</StatusBoard>

<Ask label="Open questions">
rollout | Which rollout? | required | One region first; All at once
owner | Who is on call? | advisory
</Ask>

<Checklist label="Before launch">
tested | Browser verified | required
</Checklist>

<Approve label="Approve the launch">
Confirm **readiness**.
</Approve>
`;

const dirs: string[] = [];
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
});

async function planFile(text = source): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "muse-parts-"));
  dirs.push(dir);
  const file = join(dir, "plan.mdx");
  await writeFile(file, text);
  return file;
}

async function save(file: string, input: Omit<Feedback, "version">): Promise<string> {
  const text = await readFile(file, "utf8");
  const { parts } = await renderPages({ source: text, format: "mdx", path: file });
  await saveFeedback(file, { ...input, version: version(text) }, parts);
  return readFile(file, "utf8");
}

const render = (text: string, reviewVersion?: string) => renderPages({ source: text, format: "mdx", path: "plan.mdx", reviewVersion });
const endmatterBlocks = (text: string) => text.match(/\n---\n/g)?.length ?? 0;

describe("Ask, Checklist and Approve in a document", () => {
  test("render next to other document parts through the plan route", async () => {
    const file = await planFile();
    const { staticExportPath, parseError } = await renderPlanFolder(join(file, ".."));
    expect(parseError).toBeUndefined();
    const html = await readFile(staticExportPath, "utf8");
    for (const block of ["stats", "ask", "checklist", "approve"]) expect(html).toContain(`data-block="${block}"`);
    expect(html).toContain("<strong>readiness</strong>");
  });

  test("controls work only in a live review", async () => {
    const controls = (html: string) => html.match(/<(?:input|textarea)[^>]*data-(?:answer|check)=[^>]*>/g) ?? [];
    const still = controls((await render(source)).staticExport);
    const live = controls((await render(source, "v1")).staticExport);
    expect(still).toHaveLength(4);
    expect(live).toHaveLength(4);
    expect(still.every((tag) => tag.includes("disabled"))).toBe(true);
    expect(live.some((tag) => tag.includes("disabled"))).toBe(false);
  });

  test("the old form still goes to the plan route", async () => {
    const file = await planFile('---\ntitle: Old\nslug: old\n---\n\n<Checklist id="checks" title="Readiness">\ntested | Browser verified | required\n</Checklist>\n');
    const { indexPath } = await renderPlanFolder(join(file, ".."));
    expect(await readFile(indexPath, "utf8")).toContain("data-plan-checklist");
  });

  for (const [name, text, message] of [
    ["an unknown policy", '<Ask label="Q">\na | Why? | must\n</Ask>\n', "plan.mdx:2:12"],
    ["a single option", '<Ask label="Q">\na | Why? | required | Only\n</Ask>\n', "at least two different options"],
    ["a repeated option", '<Ask label="Q">\na | Why? | required | Yes; Yes\n</Ask>\n', "at least two different options"],
    ["an id used in two parts", '<Ask label="Q">\na | Why?\n</Ask>\n\n<Checklist label="C">\na | Done\n</Checklist>\n', '"a" is used twice'],
    ["an id that is not a plain name", '<Checklist label="C">\n__proto__ | Done\n</Checklist>\n', "must start with a letter"],
  ] as const) {
    test(`refuses ${name}`, async () => {
      await expect(render(text)).rejects.toThrow(message);
    });
  }
});

describe("saved values", () => {
  test("live in one endmatter block and come back in a render", async () => {
    const file = await planFile();
    await save(file, { action: "answer", targetId: "rollout", message: "One region first" });
    await save(file, { action: "answer", targetId: "owner", message: 'Ann: "yes"\n---\nand Bo' });
    const text = await save(file, { action: "check", targetId: "tested", message: "true" });
    expect(text.startsWith(source)).toBe(true);
    expect(endmatterBlocks(text)).toBe(1);
    expect(readReviewData(text)).toEqual({ answers: { rollout: "One region first", owner: 'Ann: "yes"\n---\nand Bo' }, checklist: { tested: true } });
    expect(validateRoughdraftMarkdown(text).errors).toEqual([]);
    const html = (await render(text)).staticExport;
    expect(html).toMatch(/<input[^>]*checked=""[^>]*value="One region first"|<input[^>]*value="One region first"[^>]*checked=""/);
    expect(html).toContain("and Bo</textarea>");
    expect(html).not.toContain("<p>answers:");
  });

  test("share the block with comments, whichever comes first", async () => {
    const file = await planFile();
    await save(file, { action: "answer", targetId: "owner", message: "Ann" });
    await save(file, { action: "comment", message: "Check timing" });
    const text = await save(file, { action: "check", targetId: "tested", message: "true" });
    expect(endmatterBlocks(text)).toBe(1);
    expect(readReviewData(text)).toEqual({ answers: { owner: "Ann" }, checklist: { tested: true } });
    const [comment] = extractRoughdraftReviewIndex(text).items;
    expect(comment.text).toBe("Check timing");
    const resolved = await save(file, { action: "resolve", targetId: comment.id, message: "" });
    expect(extractRoughdraftReviewIndex(resolved).items[0].status).toBe("resolved");
    expect(readReviewData(resolved).answers).toEqual({ owner: "Ann" });
    expect(validateRoughdraftMarkdown(resolved).errors).toEqual([]);
  });

  test("clearing the last value restores the file", async () => {
    const file = await planFile();
    await save(file, { action: "answer", targetId: "owner", message: "Ann" });
    await save(file, { action: "check", targetId: "tested", message: "true" });
    await save(file, { action: "check", targetId: "tested", message: "false" });
    const text = await save(file, { action: "answer", targetId: "owner", message: "" });
    expect(text.trimEnd()).toBe(source.trimEnd());
    expect(endmatterBlocks(text)).toBe(0);
  });

  test("an answer can be given to a passage that has a comment on it", async () => {
    const file = await planFile();
    await save(file, { action: "comment", selection: "One region first", message: "Which one?" });
    const text = await save(file, { action: "answer", targetId: "rollout", message: "One region first" });
    expect(readReviewData(text).answers.rollout).toBe("One region first");
    expect((await render(text)).staticExport).not.toContain("no longer an option");
  });

  test("refuse unknown ids, unlisted options and review marks", async () => {
    const file = await planFile();
    await expect(save(file, { action: "answer", targetId: "nope", message: "x" })).rejects.toThrow("not in the document");
    await expect(save(file, { action: "check", targetId: "rollout", message: "true" })).rejects.toThrow("not in the document");
    await expect(save(file, { action: "answer", targetId: "rollout", message: "Never" })).rejects.toThrow("listed options");
    await expect(save(file, { action: "answer", targetId: "owner", message: "{>>hi<<}" })).rejects.toThrow("review marks");
    expect(await readFile(file, "utf8")).toBe(source);
  });

  test("a document that only talks about answers is left alone", async () => {
    const text = "# Notes\n\nIntro.\n\n---\nanswers: none yet\n";
    expect(readReviewData(text)).toEqual({ answers: {}, checklist: {} });
    expect((await render(text)).staticExport).toContain("answers: none yet");
  });
});

async function withReview(file: string, run: (url: string) => Promise<void>): Promise<void> {
  const log = console.error;
  const url = Promise.withResolvers<string>();
  console.error = (line: string) => url.resolve(line);
  const review = openReview([file, "--no-open", "--json", "--timeout", "20"]);
  try {
    const address = await Promise.race([url.promise, review.then(() => "")]);
    console.error = log;
    try {
      await run(address);
    } finally {
      const text = await readFile(file, "utf8");
      await fetch(address, {
        method: "POST",
        headers: { "Content-Type": "application/json", origin: new URL(address).origin },
        body: JSON.stringify({ action: "done", message: "", version: version(text) }),
      });
    }
  } finally {
    console.error = log;
    await review;
  }
}

describe("muse open", () => {
  test("a stale version returns 409 and changes nothing", async () => {
    const file = await planFile();
    await withReview(file, async (url) => {
      const post = (stale: string) => fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", origin: new URL(url).origin },
        body: JSON.stringify({ action: "answer", targetId: "owner", message: "Ann", version: stale }),
      });
      expect((await post("old")).status).toBe(409);
      expect(await readFile(file, "utf8")).toBe(source);
      expect((await post(version(source))).status).toBe(200);
      expect((await post(version(source))).status).toBe(409);
    });
  }, 25000);

  test.skipIf(!process.env.CI && !existsSync(executablePath))("answers and ticks survive a reload", async () => {
    const file = await planFile();
    await withReview(file, async (url) => {
      const browser = await puppeteer.launch({ args: process.env.CI ? ["--no-sandbox"] : [] });
      try {
        const page = await browser.newPage();
        page.setDefaultTimeout(4000);
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(String(error)));
        await page.goto(url);
        const saved = (id: string) => page.waitForFunction((name) => document.querySelector(`[data-saved="${name}"]`)?.textContent === "Saved", {}, id);
        await page.focus('[data-answer="rollout"]');
        await page.keyboard.press("Space");
        await saved("rollout");
        await page.type('[data-answer="owner"]', "Ann");
        await page.click('[data-check="tested"]');
        await saved("owner");
        await saved("tested");
        await page.type("[data-message]", "One comment");
        await Promise.all([page.waitForNavigation(), page.click("[data-comment]")]);
        expect(await page.$eval('[data-answer="rollout"]', (input) => (input as HTMLInputElement).checked)).toBe(true);
        expect(await page.$eval('[data-answer="owner"]', (input) => (input as HTMLTextAreaElement).value)).toBe("Ann");
        expect(await page.$eval('[data-check="tested"]', (input) => (input as HTMLInputElement).checked)).toBe(true);

        await page.type('[data-answer="owner"]', " {>>x<<}");
        await page.click("[data-done]");
        await page.waitForFunction(() => document.querySelector("[data-result]")?.textContent?.includes("not saved yet"));
        expect(readReviewData(await readFile(file, "utf8")).answers.owner).toBe("Ann");
        expect(errors).toEqual([]);
      } finally {
        await browser.close();
      }
    });
  }, 25000);
});
