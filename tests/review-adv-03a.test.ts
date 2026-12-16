import { describe, expect, test } from "bun:test";
import { compile } from "@mdx-js/mdx";
import {
  liftReviewLayer,
  restoreReviewLayer,
} from "../plugins/Muse/skills/do-muse/tools/interactive-plan/review-layer";

const M = "{>>c<<}{#c1}";
const END = '\n\n---\ncomments:\n  c1:\n    by: ed\n    at: "2026-04-28T12:00:00Z"\n';

describe("ADV-03a fragments", () => {
  for (const body of ["<>abc " + M + " xyz</>\n", "<>\n\n" + M + "\n\n</>\n", "<>" + M + "</>\n"]) {
    test(JSON.stringify(body), async () => {
      const text = body + END;
      const lifted = liftReviewLayer(text, "a.mdx");
      expect(lifted.spans).toHaveLength(1);
      await compile(lifted.source);
      expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
    });
  }
  test("a self-closing element stays fully protected", () => {
    const lifted = liftReviewLayer('<Card title="{>>x<<}{#d1}" />\n\nText ' + M + END, "a.mdx");
    expect(lifted.spans).toHaveLength(1);
    expect(lifted.source).toContain('title="{>>x<<}{#d1}"');
  });
});
