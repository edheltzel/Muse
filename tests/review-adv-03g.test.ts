import { describe, expect, test } from "bun:test";
import {
  liftReviewLayer,
  restoreReviewLayer,
} from "../plugins/Muse/skills/do-muse/tools/interactive-plan/review-layer";

const END = '\n\n---\ncomments:\n  c1:\n    by: ed\n    at: "2026-04-28T12:00:00Z"\n';
const eols = [
  ["LF", (t: string) => t],
  ["CRLF", (t: string) => t.replaceAll("\n", "\r\n")],
] as const;

describe("ADV-03g the settled mark must share the opener", () => {
  for (const [eol, convert] of eols) {
    test("a crossing highlight with an attached comment refuses (" + eol + ")", () => {
      const text = convert("<!-- {== -->\n\nLater t==}{>>c<<}");
      expect(() => liftReviewLayer(text, "md")).toThrow(/HTML block/);
    });
    test("same with an indexed comment (" + eol + ")", () => {
      const text = convert("<!-- {== -->\n\nLater t==}{>>c<<}{#c1}" + END);
      expect(() => liftReviewLayer(text, "md")).toThrow(/HTML block/);
    });
    test("same with code before it (" + eol + ")", () => {
      const text = convert("    {==\n\n<!-- {== -->\n\nLater t==}{>>c<<}");
      expect(() => liftReviewLayer(text, "md")).toThrow(/HTML block/);
    });
    test("same across multiple HTML blocks (" + eol + ")", () => {
      const text = convert("<!-- a -->\n\n<!-- {== -->\n\nLater t==}{>>c<<}");
      expect(() => liftReviewLayer(text, "md")).toThrow(/HTML block/);
    });
    test("a real paired highlight and comment still lifts (" + eol + ")", () => {
      const text = convert("<!-- {== -->\n\nLater {==t==}{>>c<<}{#c1}" + END);
      const lifted = liftReviewLayer(text, "md");
      expect(lifted.spans.map((s) => s.raw)).toEqual(["{==t==}{>>c<<}{#c1}"]);
      expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
    });
  }
});
