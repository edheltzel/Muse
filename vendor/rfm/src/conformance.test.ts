import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { extractRoughdraftReviewIndex, validateRoughdraftMarkdown } from "./index";

const ESCAPED_UPSTREAM_FIXTURES = new Set(["anchored-comment.json", "suggestion-with-reply.json"]);

export function decodeFixtureMarkdown(fixtureFile: string, source: string): string {
  return ESCAPED_UPSTREAM_FIXTURES.has(fixtureFile) ? source.replaceAll("\\n", "\n") : source;
}

const dir = join(import.meta.dir, "..", "spec", "fixtures");
const files = readdirSync(dir).filter((f) => f.endsWith(".json"));

describe("decodeFixtureMarkdown", () => {
  test("RFM-07: a one-line fixture that is not a known escaped upstream fixture is never decoded", () => {
    const oneLine = "{>>use \\n literally<<}{#c1}";
    expect(decodeFixtureMarkdown("custom-fixture.json", oneLine)).toBe(oneLine);
  });
  test("RFM-07: only the two known escaped upstream fixtures are decoded", () => {
    expect(decodeFixtureMarkdown("anchored-comment.json", "a\\nb")).toBe("a\nb");
    expect(decodeFixtureMarkdown("suggestion-with-reply.json", "a\\nb")).toBe("a\nb");
  });
  test("keeps real multi-line markdown untouched", () => {
    const real =
      '{>>use \\n literally<<}{#c1}\n\n---\ncomments:\n  c1:\n    by: ed\n    at: "2026-04-28T12:00:00Z"\n';
    expect(decodeFixtureMarkdown("anchored-comment.json", "x")).toBe("x");
    expect(decodeFixtureMarkdown("custom.json", real)).toBe(real);
    expect(validateRoughdraftMarkdown(real).errors).toEqual([]);
  });
  test("decodes a single-line escaped fixture", () => {
    expect(decodeFixtureMarkdown("anchored-comment.json", "a\\nb")).toBe("a\nb");
  });
});

describe("vendored test import", () => {
  test("index.test.ts uses bun:test", () => {
    const head = readFileSync(join(import.meta.dir, "index.test.ts"), "utf8").split("\n", 1)[0];
    expect(head).toContain('"bun:test"');
  });
});

describe("RFM 0.2 conformance fixtures", () => {
  test("fixtures exist", () => {
    expect(files.length).toBeGreaterThan(0);
  });

  for (const file of files) {
    const fixture = JSON.parse(readFileSync(join(dir, file), "utf8"));
    const markdown: string = decodeFixtureMarkdown(file, fixture.source.markdown);

    test(file + " validates", () => {
      expect(fixture.format).toBe("roughdraft-flavored-markdown");
      expect(fixture.version).toBe("0.2");
      const result = validateRoughdraftMarkdown(markdown);
      expect(result.errors).toEqual([]);
      expect(result.ok).toBe(true);
    });

    test(file + " matches its review index", () => {
      const items = extractRoughdraftReviewIndex(markdown).items;
      for (const c of fixture.comments) {
        const item = items.find((i) => i.id === c.id);
        expect(item).toBeDefined();
        expect(item?.author).toBe(c.by);
        expect(item?.createdAt).toBe(c.at);
        if (c.body !== undefined) expect(item?.text).toBe(c.body);
        if (c.anchor) expect(item?.anchorText).toBe(c.anchor.text);
        if (c.re) expect(item?.parentId).toBe(c.re);
      }
      for (const s of fixture.suggestions) {
        const item = items.find((i) => i.id === s.id);
        expect(item).toBeDefined();
        expect(item?.kind).toBe("suggestion");
        expect(item?.suggestionKind).toBe(s.kind);
        expect(item?.text).toBe(s.text);
        expect(item?.author).toBe(s.by);
      }
    });
  }
});
