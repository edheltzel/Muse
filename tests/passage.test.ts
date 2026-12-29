import { afterEach, describe, expect, test } from "bun:test";
import { readFile } from "node:fs/promises";

import { findPassage } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/passage";
import { renderPages } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/render-page";
import { extractRoughdraftReviewIndex, validateRoughdraftMarkdown } from "../plugins/Muse/vendor/rfm/src/index";
import { passage, removeReviewFiles, reviewFile, saveReview } from "./support/live-review";

afterEach(removeReviewFiles);

const cut = (text: string, quote: string, block: string, nth = 0, format: "md" | "mdx" = "md") => {
  const range = findPassage(text, format, passage(quote, block, nth));
  return range && text.slice(range.start, range.end);
};

describe("a selected passage is found in the source", () => {
  const cases: [string, string, string, string, string][] = [
    ["plain text", "One two three.", "two", "One two three.", "two"],
    ["a passage over a line break", "One two\nthree four.", "two three", "One two three four.", "two\nthree"],
    ["a line break in a quote block", "> One two\n> three four.", "two three", "One two three four.", "two\n> three"],
    ["a line break in a list item", "- One two\n  three four.", "two three", "One two three four.", "two\n  three"],
    ["a whole bold word", "It is **very** late.", "very", "It is very late.", "**very**"],
    ["part of a bold word", "It is **very much** late.", "much", "It is very much late.", "much"],
    ["bold text and what follows", "It is **very** late.", "very late", "It is very late.", "**very** late"],
    ["a cut through bold text widens", "It is **very much** late.", "much late", "It is very much late.", "**very much** late"],
    ["part of code widens to the code", "Run `vp install` now.", "install", "Run vp install now.", "`vp install`"],
    ["a cut through a link widens", "See [the docs](https://a.b) today.", "docs today", "See the docs today.", "[the docs](https://a.b) today"],
    ["nested formatting", "A **bold *and slanted* word** here.", "slanted word", "A bold and slanted word here.", "*and slanted* word"],
    ["an escaped sign", "Pay 5\\* now.", "5* now", "Pay 5* now.", "5\\* now"],
    ["only an escaped sign", "Pay 5\\* now.", "*", "Pay 5* now.", "\\*"],
    ["an entity at the end", "Tea &amp; milk", "Tea &", "Tea & milk", "Tea &amp;"],
    ["an entity outside the basic plane", "Go &#x1F600; now", "now", "Go \u{1F600} now", "now"],
    ["an entity", "Salt &amp; pepper.", "& pepper", "Salt & pepper.", "&amp; pepper"],
    ["text after frontmatter", "---\ntitle: One two\n---\n\nOne two three.", "One two", "One two three.", "One two"],
    ["text after an earlier mark", 'A {==b==}{>>x<<}{id="c1" by="E" at="2026-01-01T00:00:00Z"} c d.', "c d", "A b c d.", "c d"],
  ];
  for (const [name, text, quote, block, expected] of cases) {
    test(name, () => expect(cut(text, quote, block)).toBe(expected));
  }

  test("the right one of several equal blocks and of several equal words", () => {
    const text = "Same words.\n\nOther.\n\nSame words.\n\nA cat and a cat.";
    const second = findPassage(text, "md", passage("Same words.", "Same words.", 1))!;
    expect(second.start).toBe(text.lastIndexOf("Same words."));
    const block = "A cat and a cat.";
    const last = findPassage(text, "md", { block, nth: 0, start: block.lastIndexOf("cat"), end: block.lastIndexOf("cat") + 3 })!;
    expect(last.start).toBe(text.lastIndexOf("cat"));
  });

  test("text inside a part, and in pipe rows when it occurs once", () => {
    const text = '<Callout title="Note">\nShip after **QA**.\n</Callout>\n\n<Ask label="Q">\na | Which one? | required | First; Second\nb | Why First?\n</Ask>\n';
    expect(cut(text, "after QA", "Ship after QA.", 0, "mdx")).toBe("after **QA**");
    expect(cut(text, "Which one?", "Which one?", 0, "mdx")).toBe("Which one?");
    expect(cut(text, "First", "First", 0, "mdx")).toBeUndefined();
  });

  test("nothing for text that is not in the document, is generated, or is marked", () => {
    expect(cut("One two.", "two", "One two three.")).toBeUndefined();
    expect(cut("Sum {1 + 1} here.", "2 here", "Sum 2 here.", 0, "mdx")).toBeUndefined();
    expect(cut('A {==b==}{>>x<<}{id="c1" by="E" at="2026-01-01T00:00:00Z"} c.', "b c", "A b c.")).toBeUndefined();
    expect(findPassage("One two.", "md", { block: "One two.", nth: 3, start: 0, end: 3 })).toBeUndefined();
    expect(findPassage("One two.", "md", { block: "One two.", nth: 0, start: 5, end: 99 })).toBeUndefined();
  });
});

describe("marks written into formatted text", () => {
  for (const name of ["plan.md", "plan.mdx"]) {
    test(`${name}: keep the formatting, show the thread, and stay valid RFM`, async () => {
      const file = await reviewFile("# Plan\n\nIt is **very much** late, see [the docs](https://a.b) or `run it`.\n\n- One two\n  three\n", name);
      const block = "It is very much late, see the docs or run it.";
      await saveReview(file, { action: "comment", message: "Why {so}\nlate?", place: passage("much late", block) });
      await saveReview(file, { action: "comment", message: "Broken link", place: passage("docs or run", block) });
      const { text, items } = await saveReview(file, { action: "suggest", message: "1 2 3", place: passage("two three", "One two three") });
      expect(text).toContain("It is {==**very much** late==}{>>Why {so} late?<<}");
      expect(text).toContain("see {==[the docs](https://a.b) or `run it`==}{>>Broken link<<}");
      expect(text).toContain("- One {~~two\n  three~>1 2 3~~}");
      expect(items.map((item) => item.text)).toEqual(["Why {so} late?", "Broken link", "1 2 3"]);
      expect(validateRoughdraftMarkdown(text).errors).toEqual([]);
      const { staticExport } = await renderPages({ source: text, format: name.endsWith("x") ? "mdx" : "md" });
      const article = staticExport.match(/<article class="doc">([\s\S]*?)<\/article>/)![1];
      expect(article).toMatch(/It is <mark[^>]*data-review-id="[^"]+"[^>]*><strong>very much<\/strong> late<\/mark><button/);
      expect(article).toMatch(/<mark[^>]*><a href="https:\/\/a\.b">the docs<\/a> or <code>run it<\/code><\/mark>/);
      expect(article).not.toContain("\uE000");
    });
  }

  test("a mark whose passage opens a tag it does not close still renders a whole page", async () => {
    const { staticExport } = await renderPages({ source: 'A {==**b==}{>>x<<}{id="c1" by="E" at="2026-01-01T00:00:00Z"} c** d.\n', format: "md" });
    expect(staticExport).toContain('data-review-badge="c1"');
    expect(staticExport).not.toContain("\uE000");
  });

  test("a replacement across a marked passage and delimiters in a message are refused", async () => {
    const file = await reviewFile("One two three.\n", "plan.md");
    await saveReview(file, { action: "comment", message: "x", place: passage("two", "One two three.") });
    const before = await readFile(file, "utf8");
    await expect(saveReview(file, { action: "suggest", message: "y", place: passage("two three", "One two three.") })).rejects.toThrow("Write a comment on it instead");
    for (const message of ["a <<} b", "{>>nested<<}", "a ~> b", '{id="x"} {#c1}']) {
      await expect(saveReview(file, { action: "comment", message, place: passage("three", "One two three.") })).rejects.toThrow("without review marks");
    }
    expect(await readFile(file, "utf8")).toBe(before);
    expect(extractRoughdraftReviewIndex(before).items).toHaveLength(1);
  });
});
