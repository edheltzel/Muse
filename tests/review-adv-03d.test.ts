import { describe, expect, test } from "bun:test";
import { liftReviewLayer } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/review-layer";

const END = '\n\n---\ncomments:\n  c1:\n    by: ed\n    at: "2026-04-28T12:00:00Z"\n';
const marks = { highlight: "{==t==}", comment: "{>>c<<}{#c1}" };

describe("ADV-03d HTML block diagnostic", () => {
  for (const tag of ["div", "Card"]) {
    for (const [kind, mark] of Object.entries(marks)) {
      test(tag + " with a " + kind + " on its own line", () => {
        const text =
          "<" + tag + ">\n" + mark + "\n</" + tag + ">\n" + (kind === "comment" ? END : "");
        expect(() => liftReviewLayer(text, "a.md")).toThrow(/inside an HTML block/);
      });
    }
  }
});
