import { describe, expect, test } from "bun:test";
import { compile } from "@mdx-js/mdx";
import {
  appendRoughdraftDocumentComment,
  extractRoughdraftReviewIndex,
  validateRoughdraftMarkdown,
} from "../vendor/rfm/src/index";
import {
  liftReviewLayer,
  restoreReviewLayer,
} from "../plugins/Muse/skills/do-muse/tools/interactive-plan/review-layer";

import { DEAD, LIVE, MARK, contexts } from "./fixtures/review/contexts";
import { structure } from "./fixtures/review/structure";

const eols = [
  ["LF", (text: string) => text],
  ["CRLF", (text: string) => text.replaceAll("\n", "\r\n")],
] as const;

async function compiledOutput(source: string): Promise<string | null> {
  try {
    return String(await compile(source));
  } catch {
    return null;
  }
}

function componentCount(output: string, tag: string): number {
  return output.match(new RegExp("_jsxs?\\(" + tag + ",", "g"))?.length ?? 0;
}

async function compiles(source: string): Promise<boolean> {
  try {
    await compile(source);
    return true;
  } catch {
    return false;
  }
}

describe("round 3 repros", () => {
  const repros: Array<{ id: string; name: string; text: string; spans: number }> = [
    {
      id: "RFM-09",
      name: "backslash directly before a mark",
      text: "Use \\" + MARK + "\n",
      spans: 1,
    },
    {
      id: "RFM-05a",
      name: "fence opened inside a list item",
      text: "- ~~~md\n  code\n  ~~~\n\nText " + MARK + "\n",
      spans: 1,
    },
    {
      id: "RFM-05b",
      name: "tilde fence in a nested blockquote ends with the quote",
      text: "> > ~~~md\n> > code\n> Text " + MARK + "\n",
      spans: 1,
    },
    {
      id: "RFM-05b",
      name: "backtick fence in a nested blockquote ends with the quote",
      text: "> > ```md\n> > code\n> Text " + MARK + "\n",
      spans: 1,
    },
    {
      id: "RFM-11a",
      name: "prose between thematic breaks is not frontmatter",
      text: "---\n\nNote: see " + MARK + "\n\n---\n\nEnd\n",
      spans: 1,
    },
    {
      id: "RFM-01",
      name: "nested template string inside an expression",
      text: "{`outer ${` }" + MARK + "`}`}\n",
      spans: 0,
    },
  ];

  for (const repro of repros) {
    for (const [eolName, convert] of eols) {
      test(repro.id + " " + repro.name + " (" + eolName + ")", async () => {
        const text = convert(repro.text);
        const lifted = liftReviewLayer(text);
        expect(lifted.spans).toHaveLength(repro.spans);
        expect(await compiles(lifted.source)).toBe(true);
        expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
      });
    }
  }

  for (const [eolName, convert] of eols) {
    test("RFM-11b BOM before frontmatter (" + eolName + ")", () => {
      const text = convert('\uFEFF---\ntitle: "{>>example<<}"\n---\n\nText ' + MARK + "\n");
      const lifted = liftReviewLayer(text);
      expect(lifted.spans).toHaveLength(1);
      expect(lifted.source).toContain('title: "{>>example<<}"');
      expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
    });
  }
});

describe("review marks in every context", () => {
  for (const context of contexts) {
    for (const [eolName, convert] of eols) {
      test(context.name + " (" + eolName + ")", async () => {
        const text = convert(context.text);
        const lifted = liftReviewLayer(text);
        const live = text.split("{>>live<<}{#l1}").length - 1;
        expect(lifted.spans).toHaveLength(context.spans ?? live);
        expect(lifted.spans.filter((span) => span.raw.includes("live"))).toHaveLength(live);
        if (text.includes(DEAD)) expect(lifted.source).toContain(DEAD);
        const index = extractRoughdraftReviewIndex(text).items.filter((item) => item.id === "l1");
        expect(index).toHaveLength(context.rfmMissesLive ? 0 : live);
        if (context.compiles !== false) {
          const output = await compiledOutput(lifted.source);
          expect(output).not.toBeNull();
          expect(componentCount(output ?? "", lifted.tag)).toBe(context.components ?? live);
        }
        expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
      });
    }
  }

  test("every context validates in RFM or only has diagnostics, never throws", () => {
    for (const context of contexts)
      expect(() => validateRoughdraftMarkdown(context.text)).not.toThrow();
  });
});

describe("round 4 repros", () => {
  const cases: Array<{
    id: string;
    name: string;
    text: string;
    run: (text: string) => Promise<void>;
  }> = [
    {
      id: "RFM-09",
      name: "backslash directly before a mark becomes a real component",
      text: "Use \\" + MARK + "\n",
      run: async (text) => {
        const lifted = liftReviewLayer(text);
        expect(componentCount((await compiledOutput(lifted.source)) ?? "", lifted.tag)).toBe(1);
        expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
      },
    },
    {
      id: "RFM-13",
      name: "standalone highlight compiles and restores",
      text: "{==only==}\n",
      run: async (text) => {
        const lifted = liftReviewLayer(text);
        expect(lifted.spans.map((span) => span.kind)).toEqual(["highlight"]);
        expect(await compiles(lifted.source)).toBe(true);
        expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
      },
    },
    {
      id: "RFM-14a",
      name: "an element does not push the document into a plain-Markdown fallback",
      text: "<div>Text " + MARK + "</div>\n\n{==only==}\n",
      run: async (text) => {
        const lifted = liftReviewLayer(text);
        expect(lifted.spans.map((span) => span.kind)).toEqual(["comment", "highlight"]);
        expect(await compiles(lifted.source)).toBe(true);
        expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
      },
    },
    {
      id: "RFM-14b",
      name: "a mark inside a JS string stays when the document also has a standalone highlight",
      text: "{'" + MARK + "'}\n\n{==only==}\n",
      run: async (text) => {
        const lifted = liftReviewLayer(text);
        expect(lifted.spans.map((span) => span.kind)).toEqual(["highlight"]);
        expect(lifted.source).toContain("{'" + MARK + "'}");
        expect(await compiles(lifted.source)).toBe(true);
      },
    },
    {
      id: "RFM-14c",
      name: "unrelated MDX syntax errors are refused with a clear error",
      text: "<div>\n\nText " + MARK + "\n",
      run: async (text) => {
        expect(() => liftReviewLayer(text)).toThrow(/MDX/);
      },
    },
    {
      id: "RFM-15",
      name: "backticks in separate expressions are not inline code",
      text: '{"`"} Text ' + MARK + ' {"`"}\n',
      run: async (text) => {
        const lifted = liftReviewLayer(text);
        expect(lifted.spans).toHaveLength(1);
        expect(componentCount((await compiledOutput(lifted.source)) ?? "", lifted.tag)).toBe(1);
        expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
      },
    },
    {
      id: "RFM-16",
      name: "a highlight opener inside inline code does not start the highlight",
      text: "{==a `{==` b==}" + MARK + "\n",
      run: async (text) => {
        const lifted = liftReviewLayer(text);
        expect(lifted.spans).toHaveLength(1);
        expect(componentCount((await compiledOutput(lifted.source)) ?? "", lifted.tag)).toBe(1);
        expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
      },
    },
    {
      id: "RFM-17",
      name: "a highlight followed by a suggestion stays separate",
      text: '{==x==}{++check++}{id="c1" by="ed" at="2026-04-28T12:00:00Z"}\n',
      run: async (text) => {
        const lifted = liftReviewLayer(text);
        expect(lifted.spans.map((span) => span.kind)).toEqual(["highlight", "addition"]);
        expect(componentCount((await compiledOutput(lifted.source)) ?? "", lifted.tag)).toBe(2);
        expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
      },
    },
    {
      id: "RFM-18a",
      name: "image alt text stays clean and one anchor follows the image",
      text: "![Text " + MARK + "](http://example.com/a.png)\n",
      run: async (text) => {
        const lifted = liftReviewLayer(text);
        expect(lifted.spans).toHaveLength(1);
        const nl = text.includes("\r\n") ? "\r\n" : "\n";
        expect(lifted.source).toBe(
          "![Text ](http://example.com/a.png)<" + lifted.tag + ' n="0" />' + nl,
        );
        const output = (await compiledOutput(lifted.source)) ?? "";
        expect(output).toContain('alt: "Text "');
        expect(componentCount(output, lifted.tag)).toBe(1);
        expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
      },
    },
    {
      id: "RFM-18b",
      name: "a single-quoted link title stays clean and gets an anchor",
      text: "[link](http://example.com '" + MARK + "')\n",
      run: async (text) => {
        const lifted = liftReviewLayer(text);
        const output = (await compiledOutput(lifted.source)) ?? "";
        expect(output).toContain('href: "http://example.com"');
        expect(output).not.toContain("MuseReview1_text");
        expect(componentCount(output, lifted.tag)).toBe(1);
        expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
      },
    },
    {
      id: "RFM-18c",
      name: "a double-quoted link title with a short-id comment keeps the link and an anchor",
      text: '[link](http://example.com "{>>check<<}{#c1}")\n',
      run: async (text) => {
        const lifted = liftReviewLayer(text);
        const output = (await compiledOutput(lifted.source)) ?? "";
        expect(output).toContain('href: "http://example.com"');
        expect(componentCount(output, lifted.tag)).toBe(1);
        expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
      },
    },
    {
      id: "RFM-18d",
      name: "a mark glued to a link destination leaves the destination intact",
      text: "[link](http://example.com" + MARK + ")\n",
      run: async (text) => {
        const lifted = liftReviewLayer(text);
        const output = (await compiledOutput(lifted.source)) ?? "";
        expect(output).toContain('href: "http://example.com"');
        expect(componentCount(output, lifted.tag)).toBe(1);
        expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
      },
    },
    {
      id: "RFM-18e",
      name: "two marks in one image and a mark in a definition",
      text:
        "![a " +
        MARK +
        " b " +
        LIVE +
        "](u)\n\n[ref]: http://example.com '" +
        DEAD.replace("dead", "live2") +
        "'\n",
      run: async (text) => {
        const lifted = liftReviewLayer(text);
        expect(lifted.spans).toHaveLength(3);
        const output = (await compiledOutput(lifted.source)) ?? "";
        expect(componentCount(output, lifted.tag)).toBe(3);
        expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
      },
    },
    {
      id: "RFM-19",
      name: "a preliminary match cannot cross a code fence",
      text: "~~~\n{>>\n~~~\n\nText " + MARK + "\n",
      run: async (text) => {
        const lifted = liftReviewLayer(text);
        expect(lifted.spans).toHaveLength(1);
        expect(lifted.source).toMatch(/\{>>\r?\n~~~/);
        expect(componentCount((await compiledOutput(lifted.source)) ?? "", lifted.tag)).toBe(1);
        expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
      },
    },
    {
      id: "RFM-20",
      name: "a .md file Roughdraft wrote with a stray brace lifts as Markdown",
      text: appendRoughdraftDocumentComment("Use {#unfinished\n", {
        message: "check",
        author: "ed",
        at: "2026-04-28T12:00:00Z",
      }),
      run: async (text) => {
        expect(validateRoughdraftMarkdown(text).errors).toEqual([]);
        const lifted = liftReviewLayer(text, "notes.md");
        expect(lifted.source.trimEnd()).toBe("Use {#unfinished");
        expect(lifted.endmatter).toContain("comments:");
        expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
        expect(() => liftReviewLayer(text, "notes.mdx")).toThrow(/not valid MDX/);
      },
    },
    {
      id: "RFM-21",
      name: "a standalone highlight after a comment that mentions an opener",
      text: 'Text {>>use {==<<}{id="c1" by="ed" at="2026-04-28T12:00:00Z"} and {==yes==}\n',
      run: async (text) => {
        const lifted = liftReviewLayer(text);
        expect(lifted.spans.map((span) => span.kind)).toEqual(["comment", "highlight"]);
        expect(await compiles(lifted.source)).toBe(true);
        expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
      },
    },
  ];

  for (const repro of cases) {
    for (const [eolName, convert] of eols) {
      test(repro.id + " " + repro.name + " (" + eolName + ")", () =>
        repro.run(convert(repro.text)),
      );
    }
  }
});

describe("round 6 repros", () => {
  const cases: Array<{
    id: string;
    name: string;
    text: string;
    run: (text: string) => Promise<void>;
  }> = [
    {
      id: "RFM-22",
      name: "a mark inside a reference label keeps the link",
      text: "[x][ref" + MARK + "]\n\n[ref]: /url\n",
      run: async (text) => {
        const lifted = liftReviewLayer(text);
        const output = (await compiledOutput(lifted.source)) ?? "";
        expect(output).toContain('href: "/url"');
        expect(componentCount(output, lifted.tag)).toBe(1);
        expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
      },
    },
    {
      id: "RFM-23",
      name: "a definition anchor keeps its list item",
      text: "- [ref]: /url" + MARK + "\n  next\n",
      run: async (text) => {
        const lifted = liftReviewLayer(text);
        const base = liftReviewLayer("- [ref]: /url\n  next\n");
        expect(structure(lifted.source, lifted.tag)).toEqual(structure(base.source, base.tag));
        expect(componentCount((await compiledOutput(lifted.source)) ?? "", lifted.tag)).toBe(1);
        expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
      },
    },
    {
      id: "RFM-23b",
      name: "a definition anchor keeps its blockquote",
      text: "> [ref]: /url" + MARK + "\n> next\n",
      run: async (text) => {
        const lifted = liftReviewLayer(text);
        const base = liftReviewLayer("> [ref]: /url\n> next\n");
        expect(structure(lifted.source, lifted.tag)).toEqual(structure(base.source, base.tag));
        expect(componentCount((await compiledOutput(lifted.source)) ?? "", lifted.tag)).toBe(1);
        expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
      },
    },
    {
      id: "RFM-24a",
      name: "a tilde fence inside JSX hides its opener",
      text: "<Box>\n~~~\n{>>\n~~~\n\nText " + MARK + "\n\n</Box>\n",
      run: async (text) => {
        const lifted = liftReviewLayer(text);
        expect(lifted.spans).toHaveLength(1);
        expect(componentCount((await compiledOutput(lifted.source)) ?? "", lifted.tag)).toBe(1);
        expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
      },
    },
    {
      id: "RFM-24b",
      name: "an indented fence in a .md file is code",
      text: "    ~~~\n    {>>\n    ~~~\n\nText " + MARK + "\n",
      run: async (text) => {
        const lifted = liftReviewLayer(text, "notes.md");
        expect(lifted.spans).toHaveLength(1);
        expect(lifted.source).toContain("    {>>");
        expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
      },
    },
    {
      id: "RFM-25a",
      name: "an HTML comment holding a backtick opener does not swallow a later comment",
      text: "<!-- `{>>` -->\n\nText " + MARK + "\n",
      run: async (text) => {
        const lifted = liftReviewLayer(text, "notes.md");
        expect(lifted.spans).toHaveLength(1);
        expect(lifted.source).toContain("<!-- `{>>` -->");
        expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
      },
    },
    {
      id: "RFM-25b",
      name: "an indented code line holding a backtick opener does not swallow a later comment",
      text: "    `{>>`\n\nText " + MARK + "\n",
      run: async (text) => {
        const lifted = liftReviewLayer(text, "notes.md");
        expect(lifted.spans).toHaveLength(1);
        expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
      },
    },
  ];

  for (const repro of cases) {
    for (const [eolName, convert] of eols) {
      test(repro.id + " " + repro.name + " (" + eolName + ")", () =>
        repro.run(convert(repro.text)),
      );
    }
  }

  test("RFM-26 an edited lifted source cannot be restored in place", () => {
    const lifted = liftReviewLayer("![a " + MARK + "](u)\n");
    lifted.source = "a" + lifted.source;
    expect(() => restoreReviewLayer(lifted.source, lifted)).toThrow();
  });
});
