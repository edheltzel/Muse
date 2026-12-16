import { describe, expect, test } from "bun:test";
import {
  liftReviewLayer,
  restoreReviewLayer,
} from "../plugins/Muse/skills/do-muse/tools/interactive-plan/review-layer";

const M = "{>>c<<}{#c1}";
const END = '\n\n---\ncomments:\n  c1:\n    by: ed\n    at: "2026-04-28T12:00:00Z"\n';

describe("ADV-03c .md HTML wrappers", () => {
  for (const body of [
    "<Card>" + M + "</Card>\n",
    "<Card>" + M + " tail</Card>\n",
    "<Card>head " + M + "</Card>\n",
  ]) {
    test("inline HTML wrapper lifts: " + JSON.stringify(body), () => {
      const text = body + END;
      const lifted = liftReviewLayer(text, "a.md");
      expect(lifted.spans).toHaveLength(1);
      expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
    });
  }
  test("a mark inside a real HTML block is refused with an accurate message", () => {
    expect(() => liftReviewLayer("<div>" + M + "</div>\n" + END, "a.md")).toThrow(
      /inside an HTML block/,
    );
  });
  test("a mark inside a multi-line HTML block is refused", () => {
    expect(() => liftReviewLayer("<div>\ntext " + M + "\n</div>\n" + END, "a.md")).toThrow(
      /inside an HTML block/,
    );
  });
  test("an HTML comment without marks is left alone", () => {
    const text = "<!-- `{>>` -->\n\nText " + M + END;
    expect(liftReviewLayer(text, "a.md").spans).toHaveLength(1);
  });
});
