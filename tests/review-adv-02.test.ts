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

const AT = "2026-04-28T12:01:00Z";

describe("ADV-02 document reply line break", () => {
  test("a document reply after a final export line still lifts", () => {
    const base = appendRoughdraftDocumentComment("export const x = 1\n", {
      message: "n",
      author: "ed",
      at: AT,
    });
    const out = appendMuseReply(
      base,
      { parentId: "c1", id: "c2", message: "a", author: "AI", at: AT },
      "mdx",
    );
    expect(validateRoughdraftMarkdown(out).errors).toEqual([]);
    expect(extractRoughdraftReviewIndex(out).items.find((i) => i.id === "c2")?.parentId).toBe("c1");
    expect(out).toMatch(/export const x = 1\n\n\{>>/);
    expect(
      restoreReviewLayer(
        ...(() => {
          const l = liftReviewLayer(out, "a.mdx");
          return [l.source, l] as const;
        })(),
      ),
    ).toBe(out);
  });
});
