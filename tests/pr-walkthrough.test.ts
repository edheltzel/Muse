import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import puppeteer from "puppeteer";

import { checkFile } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/check";
import { readCommentMeta } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/review-data";
import { renderPages } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/render-page";
import { SECTIONS } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/walkthrough";
import { removeReviewFiles, reviewFile, saveReview } from "./support/live-review";
import { withHome } from "./support/muse-command";

const command = await readFile(join(import.meta.dir, "../plugins/Muse/commands/pr-walkthrough.md"), "utf8");
const example = command.match(/^```mdx\n([\s\S]*?)^```$/m)![1];
let root: string;
let page: string;

const chrome = process.env.MUSE_CHROME;
beforeEach(async () => {
  // The rules of a walkthrough need no browser. tests/layout-audit.browser.test.ts covers the layout.
  process.env.MUSE_CHROME = "";
  root = await mkdtemp(join(tmpdir(), "muse-walkthrough-"));
  await mkdir(join(root, "src"));
  for (const name of ["charge.ts", "retry.ts"]) await writeFile(join(root, "src", name), "");
  await mkdir(join(root, ".agents/diagrams/pr-1"), { recursive: true });
  page = join(root, ".agents/diagrams/pr-1/page.mdx");
});
afterEach(async () => {
  if (chrome === undefined) delete process.env.MUSE_CHROME;
  else process.env.MUSE_CHROME = chrome;
  await rm(root, { recursive: true, force: true });
  await removeReviewFiles();
});

async function problems(source: string): Promise<string[]> {
  await writeFile(page, source);
  return (await checkFile(page)).problems.map(({ at, message }) => `${at.split(":").at(-1)}: ${message}`);
}
const change = (from: string | RegExp, to: string) => {
  const next = example.replace(from, to);
  expect(next).not.toBe(example);
  return next;
};
const lineOf = (text: string) => example.slice(0, example.indexOf(text)).split("\n").length;

describe("muse check on a walkthrough", () => {
  test("the example in the command passes", async () => {
    expect(await problems(example)).toEqual([]);
  });

  for (const name of SECTIONS) {
    test(`without "${name}"`, async () => {
      const found = await problems(change(new RegExp(`^## ${name}\n[\\s\\S]*?(?=^## |$(?![\\s\\S]))`, "m"), ""));
      expect(found).toHaveLength(1);
      expect(found[0]).toContain(`The section "## ${name}" is missing`);
    });
  }

  const cases: [string, () => string, string][] = [
    ["no stamp", () => change("Made from commit 3f2a9c1. ", ""), "Made from commit"],
    ["a stamp without a real sha", () => change("3f2a9c1", "latest"), "Made from commit"],
    ["no word on what it is for", () => change("not merge authority", "helpful"), "not merge authority"],
    ["a claim without a link", () => change("- [retry.ts](../../../src/retry.ts) owns", "- `retry.ts` owns"), `${lineOf("- [retry.ts](../../../src/retry.ts) owns")}: This claim in "Architecture" links to no file`],
    ["a claim that links only to the web", () => change("See [charge.ts](../../../src/charge.ts)", "See [the issue](https://example.com/1)"), 'This claim in "Problem" links to no file'],
    ["a link to a missing file", () => change("[retry.ts](../../../src/retry.ts) owns", "[retry.ts](../../../src/gone.ts) owns"), "The linked file does not exist: ../../../src/gone.ts"],
    ["a check without a result", () => change(": 6 pass, 0 fail", ""), "needs its command in backticks and then its result"],
    ["a check without a command", () => change("`bun test tests/retry.test.ts`: 6 pass, 0 fail", "All tests pass"), "needs its command in backticks"],
    ["sections in another order", () => change("## Problem\n", "## Known limits\n").replace(/## Known limits\n(?=\n- The limit)/, "## Problem\n"), "Put the sections in this order"],
    ["an empty section", () => change(/<Ask [\s\S]*<\/Ask>\n/, ""), '"Open questions" is empty'],
    ["no file map", () => change(/<FileTree .*\/>\n/, "Two files.\n"), "needs a FileTree or a Table"],
    ["no list of checks to do", () => change(/<Checklist [\s\S]*<\/Checklist>\n/, "Look at it.\n"), "needs a Checklist"],
  ];
  for (const [name, make, message] of cases) {
    test(name, async () => {
      const found = await problems(make());
      expect(found.join("\n")).toContain(message);
      expect(found).toHaveLength(1);
    });
  }

  test('"None." is an answer, and links keep working with a line and spaces', async () => {
    await writeFile(join(root, "src", "a b.ts"), "");
    const next = change(/<Ask [\s\S]*<\/Ask>\n/, "None.\n").replace("- `bun test tests/retry.test.ts`: 6 pass, 0 fail", "None. Nobody ran them.")
      .replace(/<Checklist [\s\S]*<\/Checklist>\n/, "None.\n").replace("[retry.ts](../../../src/retry.ts) owns", "[a b.ts](../../../src/a%20b.ts#L3) owns");
    expect(await problems(next)).toEqual([]);
  });

  test("a review keeps it valid, and other documents have no such rules", async () => {
    await writeFile(page, example);
    const saved = await saveReview(page, { action: "comment", message: "Why four?", place: { block: "The limit of four attempts is written in retry.ts and cannot be configured.", nth: 0, start: 4, end: 26 } });
    expect(await problems(saved.text)).toEqual([]);
    expect(await problems("# Notes\n")).toEqual([]);
    await expect(problems("<Callout>\n")).rejects.toThrow("line 1");
  });

  test("a link by name counts, and leads to a file that exists", async () => {
    const named = example.replace("[charge.ts](../../../src/charge.ts)", "[charge.ts][charge]");
    expect(named).not.toBe(example);
    expect(await problems(`${named}\n[charge]: ../../../src/charge.ts\n`)).toEqual([]);
    expect((await problems(`${named}\n[charge]: ../../../src/gone.ts\n`)).join()).toContain("The linked file does not exist: ../../../src/gone.ts");
  });

  test("the command prints file and line and fails", async () => {
    process.env.MUSE_CHROME = await puppeteer.executablePath();
    await writeFile(page, change("3f2a9c1", "latest"));
    await withHome(async ({ muse }) => {
      const result = await muse("check", page);
      expect([result.code, result.out.endsWith('before the first section')]).toEqual([1, true]);
      expect(result.out).toMatch(/page\.mdx:\d+: /);
      expect((await muse("check", page, "--json")).json().problems).toHaveLength(1);
      await writeFile(page, example);
      expect(await muse("check", page)).toMatchObject({ code: 0, out: "No problems found" });
    });
  }, 20000);
});

test("the walkthrough of a real Muse pull request passes", async () => {
  expect((await checkFile(join(import.meta.dir, "fixtures/pr-walkthrough/page.mdx"))).problems).toEqual([]);
});

describe("comments on lines of a diff", () => {
  const patch = "--- a/src/a.ts\n+++ b/src/a.ts\n@@ -10,4 +10,5 @@\n const a = 1;\n-const b = 2;\n+const b = 3;\n+const c = 4;\n return a;\n }";
  const source = (text: string, id = "") => `# Change\n\n<Diff ${id} file="src/a.ts" patch={${JSON.stringify(text)}} />\n`;
  const comment = async (text: string, from: number, to: number) => {
    const file = await reviewFile(source(text));
    const block = (await renderPages({ source: source(text), format: "mdx" })).content.match(/data-block-id="([^"]+)"/)![1];
    const saved = await saveReview(file, { action: "comment", message: "Why?", lines: { block, from, to } });
    return { file, saved, target: readCommentMeta(saved.text)[saved.items[0].id].target! };
  };

  test("a range is saved with its numbers and shown on its last line", async () => {
    const { saved, target } = await comment(patch, 5, 6);
    expect(target).toMatchObject({ file: "src/a.ts", line: "11", lineEnd: "12", quote: "+const b = 3;\n+const c = 4;" });
    expect(saved.items[0].anchor).toBe("src/a.ts, line 11 to 12");
    const { content } = await renderPages({ source: saved.text, format: "mdx" });
    expect(content).toMatch(/\+const c = 4;<span class="muse-review-spot"[\s\S]*?<\/span>\n<\/ins>/);
  });

  test("a removed line has its old number, and later lines count on", async () => {
    expect((await comment(patch, 4, 4)).target).toMatchObject({ line: "old 11", quote: "-const b = 2;" });
    expect((await comment(patch, 7, 7)).target).toMatchObject({ line: "13", quote: " return a;" });
  });

  const cases: [string, string, "exact" | "moved" | "orphaned"][] = [
    ["nothing", patch, "exact"],
    ["the line numbers", patch.replace("@@ -10,4 +10,5 @@", "@@ -20,4 +20,5 @@"), "moved"],
    ["other lines", patch.replace(" return a;", " return a + b;"), "moved"],
    ["the lines themselves", patch.replace("const c = 4", "const c = 5"), "orphaned"],
  ];
  for (const [name, next, status] of cases) {
    test(`after a change of ${name}: ${status}`, async () => {
      const { saved } = await comment(patch, 5, 6);
      const { staticExport } = await renderPages({ source: saved.text.replace(source(patch), source(next)), format: "mdx" });
      const summary = staticExport.slice(staticExport.indexOf('id="muse-review-summary"'));
      expect(summary).toContain("src/a.ts, line 11 to 12");
      expect(summary.includes("may have changed")).toBe(status === "moved");
      expect(summary.includes("<h3>Unplaced</h3>")).toBe(status === "orphaned");
    });
  }

  test("a range outside the listing is refused", async () => {
    for (const [from, to] of [[0, 99], [3, 2], [-1, 0]]) await expect(comment(patch, from, to)).rejects.toThrow("Select it again");
  });
});
