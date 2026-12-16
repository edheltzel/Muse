import { describe, expect, test } from "bun:test";
import { compile } from "@mdx-js/mdx";
import {
  liftReviewLayer,
  restoreReviewLayer,
} from "../plugins/Muse/skills/do-muse/tools/interactive-plan/review-layer";
import { MARK } from "./fixtures/review/contexts";

async function output(source: string): Promise<string> {
  return String(await compile(source));
}

function components(out: string, tag: string): number {
  return out.match(new RegExp("_jsxs?\\(" + tag + ",", "g"))?.length ?? 0;
}

const eols = [
  ["LF", (text: string) => text],
  ["CRLF", (text: string) => text.replaceAll("\n", "\r\n")],
] as const;

describe("round 7", () => {
  for (const [eol, convert] of eols) {
    test("RFM-22 collapsed reference keeps its link (" + eol + ")", async () => {
      const text = convert("[ref" + MARK + "][]\n\n[ref]: /url\n");
      const lifted = liftReviewLayer(text);
      const out = await output(lifted.source);
      expect(out).toContain('href: "/url"');
      expect(components(out, lifted.tag)).toBe(1);
      expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
    });
    test("RFM-22 shortcut reference keeps its link (" + eol + ")", async () => {
      const text = convert("[ref" + MARK + "]\n\n[ref]: /url\n");
      const lifted = liftReviewLayer(text);
      const out = await output(lifted.source);
      expect(out).toContain('href: "/url"');
      expect(components(out, lifted.tag)).toBe(1);
      expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
    });
    test("RFM-25 indented code in .md swallows nothing (" + eol + ")", () => {
      const text = convert("    {>>\n\nText " + MARK + "\n");
      const lifted = liftReviewLayer(text, "a.md");
      expect(lifted.spans).toHaveLength(1);
      expect(lifted.source).toContain("    {>>");
      expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
    });
    test("RFM-25 a mark inside indented code in .md is literal (" + eol + ")", () => {
      const text = convert("    " + MARK + "\n");
      const lifted = liftReviewLayer(text, "a.md");
      expect(lifted.spans).toHaveLength(0);
      expect(lifted.source).toBe(text);
    });
    test(
      "RFM-27 an unmatched highlight opener in code does not swallow prose (" + eol + ")",
      () => {
        const text = convert("`{==` text {==x==}\n");
        const lifted = liftReviewLayer(text);
        expect(lifted.spans.map((span) => span.raw)).toEqual(["{==x==}"]);
        expect(lifted.source).toContain("`{==` text ");
        expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
      },
    );
    test("RFM-28 BOM before an image keeps its destination (" + eol + ")", async () => {
      const text = convert("\uFEFF![x" + MARK + "](u)\n");
      const lifted = liftReviewLayer(text);
      const out = await output(lifted.source);
      expect(out).toContain('src: "u"');
      expect(components(out, lifted.tag)).toBe(1);
      expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
    });
    for (const [name, text] of [
      ["list marker", "-" + MARK + " item\n"],
      ["quote marker", MARK + "> quote\n"],
      ["heading marker", MARK + "# title\n"],
      ["export", MARK + "export const x = 1\n"],
    ] as const) {
      test("RFM-29 " + name + " is refused loudly (" + eol + ")", () => {
        expect(() => liftReviewLayer(convert(text))).toThrow(
          /review mark c1 at line 1 can't be placed safely here/,
        );
      });
    }
    test("RFM-30 a mark before the opening delimiter is refused (" + eol + ")", () => {
      expect(() => liftReviewLayer(convert(MARK + "---\ntitle: Demo\n---\nBody\n"))).toThrow(
        /can't be placed safely/,
      );
    });
    test("RFM-30 a mark inside the closing delimiter is refused (" + eol + ")", () => {
      expect(() => liftReviewLayer(convert("---\ntitle: Demo\n-" + MARK + "--\nBody\n"))).toThrow(
        /can't be placed safely/,
      );
    });
  }

  test("RFM-26 a cloned lift cannot be restored from an edited source", () => {
    const lifted = structuredClone(liftReviewLayer("![a " + MARK + "](u)\n"));
    lifted.source = "Z" + lifted.source;
    expect(() => restoreReviewLayer(lifted.source, lifted)).toThrow();
  });
  test("RFM-26 a cloned component-only lift cannot be restored", () => {
    const lifted = structuredClone(liftReviewLayer("Text " + MARK + "\n"));
    expect(() => restoreReviewLayer(lifted.source, lifted)).toThrow();
  });
  test("RFM-26 an edited component-only source cannot be restored", () => {
    const lifted = liftReviewLayer("Text " + MARK + "\n");
    expect(() => restoreReviewLayer("Z" + lifted.source, lifted)).toThrow();
  });
});
