import { describe, expect, test } from "bun:test";
import { extractRoughdraftReviewIndex } from "../plugins/Muse/vendor/rfm/src/index";
import { appendMuseReply } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/review-write";

const MARK = (id: string) => '{>>OK<<}{id="' + id + '" by="Ed" at="2026-04-28T12:00:00Z"}';
const reply = {
  parentId: "c1",
  id: "c2",
  message: "Yes",
  author: "AI",
  at: "2026-04-28T12:02:00Z",
};

describe("ADV-01 exact parent span", () => {
  for (const format of ["md", "mdx"] as const) {
    test("a YAML-title parent with a c10 lookalike in the body is refused (" + format + ")", () => {
      const text = "---\ntitle: '" + MARK("c1") + "'\n---\n\nBody " + MARK("c10") + "\n";
      expect(extractRoughdraftReviewIndex(text).items.some((i) => i.id === "c1")).toBe(true);
      expect(() => appendMuseReply(text, reply, format)).toThrow();
    });
  }
  test("a body parent still takes a reply when c10 also exists", () => {
    const text = "Body " + MARK("c1") + " and " + MARK("c10") + "\n";
    const out = appendMuseReply(text, reply, "md");
    expect(extractRoughdraftReviewIndex(out).items.find((i) => i.id === "c2")?.parentId).toBe("c1");
  });
});
