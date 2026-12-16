import { describe, expect, test } from "bun:test";
import { compile } from "@mdx-js/mdx";
import {
  liftReviewLayer,
  restoreReviewLayer,
} from "../plugins/Muse/skills/do-muse/tools/interactive-plan/review-layer";

const M = "{>>c<<}{#c1}";
const END = '\n\n---\ncomments:\n  c1:\n    by: ed\n    at: "2026-04-28T12:00:00Z"\n';

describe("ADV-03b JSX-aware tag boundaries", () => {
  const attrs = [
    "test={1 > 0}",
    "f={(a) => a}",
    "g={a => a > 1 ? '>' : \"<\"}",
    'q="a>b"',
    "{...props}",
  ];
  for (const attr of attrs) {
    test("attribute " + attr, async () => {
      const text = "<Card " + attr + ' title="{==keep==}">text ' + M + "</Card>\n" + END;
      const lifted = liftReviewLayer(text, "a.mdx");
      expect(lifted.spans.map((s) => s.raw)).toEqual([M]);
      expect(lifted.source).toContain('title="{==keep==}"');
      await compile(lifted.source);
      expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
    });
    test("block child with attribute " + attr, async () => {
      const text = "<Card " + attr + ">\n\n" + M + "\n\n</Card>\n" + END;
      const lifted = liftReviewLayer(text, "a.mdx");
      expect(lifted.spans).toHaveLength(1);
      await compile(lifted.source);
      expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
    });
  }
});
