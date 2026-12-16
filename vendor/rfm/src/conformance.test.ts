import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { extractRoughdraftReviewIndex, validateRoughdraftMarkdown } from "./index";

const dir = join(import.meta.dir, "..", "spec", "fixtures");
const files = readdirSync(dir).filter((f) => f.endsWith(".json"));

describe("RFM 0.2 conformance fixtures", () => {
  test("fixtures exist", () => {
    expect(files.length).toBeGreaterThan(0);
  });

  for (const file of files) {
    const fixture = JSON.parse(readFileSync(join(dir, file), "utf8"));
    const markdown: string = fixture.source.markdown.replaceAll("\\n", "\n");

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
