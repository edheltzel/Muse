import { describe, expect, test } from "bun:test";
import { liftReviewLayer } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/review-layer";
import { appendMuseReply } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/review-write";

const M = "{==t==}{>>c<<}{#c1}";
const END = '\n\n---\ncomments:\n  c1:\n    by: ed\n    at: "2026-04-28T12:00:00Z"\n';
const AT = "2026-04-28T12:01:00Z";

describe("ADV-01 reply re-lift", () => {
  const base = "---\ntitle: 'It''s'\n---\n\nBody " + M + END;
  test("a parent inside frontmatter is refused", () => {
    const fm = "---\ntitle: x {>>c<<}{#c1}\n---\n\nBody\n" + END.slice(2);
    expect(() =>
      appendMuseReply(
        fm,
        { parentId: "c1", id: "c2", message: "Yes", author: "AI", at: AT },
        "mdx",
      ),
    ).toThrow();
  });
  test("a normal reply leaves frontmatter untouched and lifts", () => {
    const out = appendMuseReply(
      base,
      { parentId: "c1", id: "c2", message: "it's fine", author: "AI", at: AT },
      "mdx",
    );
    expect(out.startsWith("---\ntitle: 'It''s'\n---\n")).toBe(true);
    expect(liftReviewLayer(out, "a.mdx").spans).toHaveLength(2);
  });
  test("the format argument is required for lifting", () => {
    const out = appendMuseReply(
      "Body " + M + END,
      { parentId: "c1", id: "c2", message: "ok", author: "AI", at: AT },
      "md",
    );
    expect(liftReviewLayer(out, "a.md").spans).toHaveLength(2);
  });
});
