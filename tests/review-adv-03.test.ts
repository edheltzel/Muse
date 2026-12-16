import { describe, expect, test } from "bun:test";
import { compile } from "@mdx-js/mdx";
import {
  liftReviewLayer,
  restoreReviewLayer,
} from "../plugins/Muse/skills/do-muse/tools/interactive-plan/review-layer";

const M = "{==t==}{>>c<<}{#c1}";
const END = '\n\n---\ncomments:\n  c1:\n    by: ed\n    at: "2026-04-28T12:00:00Z"\n';

async function ok(source: string): Promise<boolean> {
  try {
    await compile(source);
    return true;
  } catch {
    return false;
  }
}

describe("ADV-03 component tags", () => {
  const docs: Array<[string, string]> = [
    ["first block", "<Card>\n\n" + M + "\n\nSecond.\n\n</Card>\n"],
    ["last block", "<Card>\n\nFirst.\n\n" + M + "\n\n</Card>\n"],
    ["only block", "<Card>\n\n" + M + "\n\n</Card>\n"],
    ["inline only", "<Card>" + M + "</Card>\n"],
    ["inline first", "<Card>" + M + " tail</Card>\n"],
    ["inline last", "<Card>head " + M + "</Card>\n"],
    ["attribute with gt", '<Card a={1 > 0} title="x>y">\n\n' + M + "\n\n</Card>\n"],
    ["self-closing", '<Card title="a" />\n\n' + M + "\n"],
  ];
  for (const [name, body] of docs) {
    for (const file of ["a.mdx", "a.md"]) {
      test(name + " (" + file + ")", async () => {
        const text = body + END;
        let lifted;
        try {
          lifted = liftReviewLayer(text, file);
        } catch (error) {
          expect(String(error)).toMatch(/can't be placed safely|did not settle/);
          expect(file).toBe("a.md");
          return;
        }
        expect(lifted.spans).toHaveLength(1);
        if (file === "a.mdx") expect(await ok(lifted.source)).toBe(true);
        expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
      });
    }
  }
});
