import { describe, expect, test } from "bun:test";
import { appendMuseReply } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/review-write";

const M = "{==t==}{>>c<<}{#c1}";
const END = '\n\n---\ncomments:\n  c1:\n    by: ed\n    at: "2026-04-28T12:00:00Z"\n';
const AT = "2026-04-28T12:01:00Z";

describe("ADV-05 close delimiters", () => {
  for (const delimiter of ["<<}", "++}", "--}", "==}", "~~}"]) {
    test("reply text with " + delimiter + " is rejected", () => {
      expect(() =>
        appendMuseReply(
          "Body " + M + END,
          { parentId: "c1", id: "c2", message: "a" + delimiter + "b", author: "AI", at: AT },
          "md",
        ),
      ).toThrow(/delimiter/);
    });
  }
});
