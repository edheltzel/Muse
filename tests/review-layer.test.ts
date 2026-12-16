import { describe, expect, test } from "bun:test";
import { compile } from "@mdx-js/mdx";
import {
  appendRoughdraftReply,
  extractRoughdraftReviewIndex,
  markRoughdraftResolved,
  validateRoughdraftMarkdown,
} from "../vendor/rfm/src/index";
import {
  liftReviewLayer,
  restoreReviewLayer,
} from "../plugins/Muse/skills/do-muse/tools/interactive-plan/review-layer";

const ENDMATTER = [
  "---",
  "comments:",
  "  c1:",
  "    by: ed",
  '    at: "2026-12-14T15:02:00Z"',
  "  c2:",
  "    by: ed",
  '    at: "2026-12-14T15:04:00Z"',
  "    block: table-1",
  "    target: rows",
  "suggestions:",
  "  s1:",
  "    by: ed",
  '    at: "2026-12-14T15:03:00Z"',
  "answers:",
  "  window: 7 days",
  "review:",
  "  status: done-reviewing",
  "",
].join("\n");

const MDX = [
  "# Billing retry",
  "",
  "We retry failed charges {~~three~>four~~}{#s1} times over {==five days==}{>>Is five enough?<<}{#c1}.",
  "",
  "<Steps>",
  '  <Step title="Queue">Failed charges go to `retry_queue`.</Step>',
  "</Steps>",
  "",
  '<Table columns={["Risk"]} rows={[["Double charge"]]} />',
  "{>>Add a row for SCA.<<}{#c2}",
  "",
  "Code span `{>>not a comment<<}{#x1}` stays.",
  "",
  "```md",
  "{==fenced==}{>>ignored<<}{#c9}",
  "```",
  "",
  ENDMATTER,
].join("\n");

describe("MDX review layer", () => {
  test("raw MDX with review marks does not compile", async () => {
    await expect(compile(MDX)).rejects.toThrow();
  });

  test("lifted MDX compiles and restores byte for byte", async () => {
    const lifted = liftReviewLayer(MDX);
    await compile(lifted.source);
    expect(lifted.source).not.toContain("{>>Is five");
    expect(lifted.spans.map((s) => s.kind)).toEqual(["substitution", "highlight", "comment"]);
    expect(restoreReviewLayer(lifted.source, lifted)).toBe(MDX);
  });

  test("marks inside code spans and fences are ignored", () => {
    const lifted = liftReviewLayer(MDX);
    expect(lifted.source).toContain("`{>>not a comment<<}{#x1}`");
    expect(lifted.source).toContain("{==fenced==}{>>ignored<<}{#c9}");
  });

  test("endmatter is lifted and restored", () => {
    const lifted = liftReviewLayer(MDX);
    expect(lifted.source).not.toContain("comments:");
    expect(lifted.endmatter).toBe("\n" + ENDMATTER);
  });

  test("a file with no review marks is unchanged", async () => {
    const plain = "# Title\n\nJust <b>text</b> and {1 + 1}.\n";
    const lifted = liftReviewLayer(plain);
    expect(lifted.source).toBe(plain);
    expect(lifted.spans).toEqual([]);
    expect(restoreReviewLayer(lifted.source, lifted)).toBe(plain);
  });

  test("unclosed markers are left alone", () => {
    const text = "Broken {==open\n\nnext paragraph {>>x<<}";
    const lifted = liftReviewLayer(text);
    expect(lifted.spans.map((s) => s.kind)).toEqual(["comment"]);
    expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
  });

  test("legacy attribute metadata is lifted with its mark", () => {
    const text =
      'Use {>>Needs a source.<<}{id="c1" by="user" at="2026-04-28T12:00:00.000Z"} here.\n';
    const lifted = liftReviewLayer(text);
    expect(lifted.spans).toHaveLength(1);
    expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
  });

  test("source containing the placeholder tag is refused", () => {
    expect(() => liftReviewLayer('<MuseReview n="0" />')).toThrow();
  });
});

describe("RFM 0.2 compatibility", () => {
  const MD = MDX.replace(/<Steps>[\s\S]*?\n\n<Table[^\n]*\n/, "");

  test("a Muse file with comments, suggestions and extra keys validates", () => {
    const result = validateRoughdraftMarkdown(MD);
    expect(result.errors).toEqual([]);
    expect(result.ok).toBe(true);
    expect(result.version).toBe("0.2");
    expect(result.summary.comments).toBe(2);
    expect(result.summary.suggestions).toBe(1);
  });

  test("the MDX file also passes the unmodified validator", () => {
    expect(validateRoughdraftMarkdown(MDX).errors).toEqual([]);
  });

  test("Roughdraft writers keep Muse-only keys", () => {
    const replied = appendRoughdraftReply(MD, {
      parentId: "c1",
      message: "Seven days.",
      author: "AI",
      at: "2026-12-14T15:06:00Z",
    });
    const resolved = markRoughdraftResolved(replied, { targetId: "c1" });
    for (const needle of [
      "block: table-1",
      "target: rows",
      "window: 7 days",
      "status: done-reviewing",
    ]) {
      expect(resolved).toContain(needle);
    }
    expect(validateRoughdraftMarkdown(resolved).errors).toEqual([]);
    const ids = extractRoughdraftReviewIndex(resolved).items.map((i) => i.id);
    expect(ids).toEqual(expect.arrayContaining(["c1", "c2", "s1"]));
    expect(ids).toHaveLength(4);
  });

  test("keys are never renamed", () => {
    expect(MD).toContain("comments:");
    expect(MD).toContain("suggestions:");
  });
});
