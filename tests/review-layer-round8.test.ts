import { describe, expect, test } from "bun:test";
import {
  appendRoughdraftDocumentComment,
  extractRoughdraftReviewIndex,
  validateRoughdraftMarkdown,
} from "../plugins/Muse/vendor/rfm/src/index";
import {
  liftReviewLayer,
  restoreReviewLayer,
} from "../plugins/Muse/skills/do-muse/tools/interactive-plan/review-layer";
import { appendMuseReply } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/review-write";
import { MARK } from "./fixtures/review/contexts";

describe("round 8", () => {
  test("RFM-32 a body after unparsable endmatter-looking YAML is kept", () => {
    const text = "Text\n\n---\ncomments: [example]\n\n## More\n\nDo not drop this. " + MARK + "\n";
    let lifted;
    try {
      lifted = liftReviewLayer(text);
    } catch (error) {
      expect(String(error)).toMatch(/can't be placed safely|endmatter/);
      return;
    }
    expect(lifted.source).toContain("Do not drop this");
    expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
  });

  test("RFM-33 a reply to a document comment is valid and indexed", () => {
    const base = appendRoughdraftDocumentComment("Text\n", {
      message: "doc note",
      author: "ed",
      at: "2026-04-28T12:00:00Z",
    });
    const replied = appendMuseReply(base, {
      parentId: "c1",
      id: "c2",
      message: "answer",
      author: "AI",
      at: "2026-04-28T12:01:00Z",
    });
    expect(validateRoughdraftMarkdown(replied).errors).toEqual([]);
    const reply = extractRoughdraftReviewIndex(replied).items.find((item) => item.id === "c2");
    expect(reply).toMatchObject({ kind: "reply", parentId: "c1", text: "answer" });
    const lifted = liftReviewLayer(replied);
    expect(restoreReviewLayer(lifted.source, lifted)).toBe(replied);
  });

  test("RFM-34 turning a tight list loose is refused", () => {
    expect(() => liftReviewLayer("- first\n  " + MARK + "\n- next\n")).toThrow(
      /can't be placed safely/,
    );
  });

  test("RFM-35 an unindexed highlight in a quoted backtick fence stays", () => {
    const text = "> ```\n> a{==hi==}" + MARK + "\n> ```\n";
    const lifted = liftReviewLayer(text);
    expect(lifted.source).toContain("{==hi==}");
    expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
  });

  test("RFM-26 mutating restore metadata is rejected", () => {
    const lifted = liftReviewLayer("![x" + MARK + "](u)\n");
    const source = lifted.source;
    (lifted.spans[0] as { fieldAt?: number }).fieldAt = 0;
    expect(() => restoreReviewLayer(source, lifted)).toThrow();
  });
  test("RFM-26 mutating a span's raw text is rejected", () => {
    const lifted = liftReviewLayer("Text " + MARK + "\n");
    lifted.spans[0]!.raw = "x";
    expect(() => restoreReviewLayer(lifted.source, lifted)).toThrow();
  });
});
