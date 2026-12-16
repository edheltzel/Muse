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

describe("ADV-03f a mark crossing out of an HTML block is never skipped silently", () => {
  for (const [eol, convert] of eols) {
    test("unaccounted closing delimiter refuses, with code before it (" + eol + ")", () => {
      const text = convert("    {==\n\n<!-- {== -->\n\nLater t==}");
      expect(() => liftReviewLayer(text, "md")).toThrow(/HTML block/);
    });
    test("unaccounted closing delimiter refuses, without code (" + eol + ")", () => {
      const text = convert("<!-- {== -->\n\nLater t==}");
      expect(() => liftReviewLayer(text, "md")).toThrow(/HTML block/);
    });
    test("an unaccounted comment close refuses with an indexed c1 (" + eol + ")", () => {
      const text = convert("    {>>\n\n<!-- {>> -->\n\nLater x<<}{#c1}" + END);
      expect(() => liftReviewLayer(text, "md")).toThrow(/HTML block/);
    });
    test("an accounted crossing still lifts the real mark (" + eol + ")", () => {
      const text = convert("    {==\n\n<!-- {== -->\n\nLater {==t==}");
      const lifted = liftReviewLayer(text, "md");
      expect(lifted.spans.map((s) => s.raw)).toEqual(["{==t==}"]);
      expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
    });
  }
});
