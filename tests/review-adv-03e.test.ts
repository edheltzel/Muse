import { describe, expect, test } from "bun:test";
import {
  liftReviewLayer,
  restoreReviewLayer,
} from "../plugins/Muse/skills/do-muse/tools/interactive-plan/review-layer";

const END = '\n\n---\ncomments:\n  c1:\n    by: ed\n    at: "2026-04-28T12:00:00Z"\n';

describe("ADV-03e candidates crossing an HTML block edge", () => {
  test("an opener in an HTML comment does not swallow a later highlight", () => {
    const text = "    {==\n\n<!-- {== -->\n\nLater {==t==}";
    const lifted = liftReviewLayer(text, "md");
    expect(lifted.spans.map((s) => s.raw)).toEqual(["{==t==}"]);
    expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
  });
  test("an opener in an HTML comment does not swallow a later indexed comment", () => {
    const text = "    {>>\n\n<!-- {>> -->\n\nLater {>>c<<}{#c1}" + END;
    const lifted = liftReviewLayer(text, "md");
    expect(lifted.spans.map((s) => s.raw)).toEqual(["{>>c<<}{#c1}"]);
    expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
  });
  test("a whole mark inside an HTML block still refuses", () => {
    expect(() => liftReviewLayer("<div>\n{==t==}\n</div>\n", "md")).toThrow(/inside an HTML block/);
  });
});
