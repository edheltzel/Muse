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

const MARK = '{>>check<<}{id="c1" by="ed" at="2026-04-28T12:00:00Z"}';
const LIVE = "{>>live<<}{#l1}";
const DEAD = "{>>dead<<}{#d1}";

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

interface ContextCase {
  name: string;
  text: string;
  compiles?: boolean;
  rfmMissesLive?: boolean;
  components?: number;
  spans?: number;
}

const contexts: ContextCase[] = [
  { name: "paragraph", text: "Text " + LIVE + " end\n" },
  { name: "emphasis", text: "*a " + LIVE + " b*\n" },
  { name: "heading", text: "# Title " + LIVE + "\n" },
  { name: "bullet list", text: "- Item " + LIVE + "\n" },
  { name: "nested ordered list", text: "1. a\n   - b " + LIVE + "\n" },
  { name: "blockquote", text: "> Text " + LIVE + "\n" },
  { name: "nested blockquote", text: "> > Text " + LIVE + "\n" },
  { name: "link text", text: "[a " + LIVE + "](http://example.com)\n" },
  { name: "table-like row", text: "| a | " + LIVE + " |\n| - | - |\n" },
  { name: "escaped brace before mark", text: "Use \\" + LIVE + " end\n" },
  { name: "escaped backslash before mark", text: "Use \\\\" + LIVE + " end\n" },
  { name: "tilde fence", text: "~~~md\n" + DEAD + "\n~~~\n\nText " + LIVE + "\n" },
  { name: "backtick fence", text: "```md\n" + DEAD + "\n```\n\nText " + LIVE + "\n" },
  {
    name: "four-backtick fence holding three",
    text: "````\n```\n" + DEAD + "\n```\n````\n\nText " + LIVE + "\n",
  },
  {
    name: "fence with a quoted closer line inside",
    text: "~~~md\n> ~~~\n" + DEAD + "\n~~~\n\nText " + LIVE + "\n",
  },
  {
    name: "fence opened in a list item",
    text: "- ~~~md\n  " + DEAD + "\n  ~~~\n\nText " + LIVE + "\n",
    rfmMissesLive: true,
  },
  {
    name: "fence in a nested blockquote",
    text: "> > ~~~md\n> > " + DEAD + "\n> Text " + LIVE + "\n",
  },
  {
    name: "backtick fence in a nested blockquote",
    text: "> > ```md\n> > " + DEAD + "\n> Text " + LIVE + "\n",
  },
  { name: "indented text is not code in MDX", text: "    Text " + LIVE + "\n" },
  { name: "inline code", text: "Use `" + DEAD + "` and " + LIVE + "\n" },
  { name: "double-backtick inline code", text: "Use ``a`b " + DEAD + "`` and " + LIVE + "\n" },
  { name: "JSX child", text: '<Callout tone="warn">Text ' + LIVE + "</Callout>\n" },
  { name: "JSX string attribute", text: '<Card title="' + DEAD + '" />\n\nText ' + LIVE + "\n" },
  {
    name: "JSX expression attribute",
    text: '<Card title={"' + DEAD + '"} />\n\nText ' + LIVE + "\n",
  },
  { name: "expression string", text: '{"' + DEAD + '"}\n\nText ' + LIVE + "\n" },
  {
    name: "expression string with escaped quote",
    text: '{"a\\"' + DEAD + '"}\n\nText ' + LIVE + "\n",
  },
  { name: "nested template string", text: "{`outer ${` }" + DEAD + "`}`}\n\nText " + LIVE + "\n" },
  { name: "ESM", text: 'export const x = "' + DEAD + '"\n\nText ' + LIVE + "\n" },
  { name: "ESM then CRLF-style blank line", text: "export const x = 1\n  \nText " + LIVE + "\n" },
  {
    name: "frontmatter",
    text: '---\ntitle: "' + DEAD + '"\n---\n\nText ' + LIVE + "\n",
    compiles: false,
  },
  {
    name: "BOM frontmatter",
    text: '\uFEFF---\ntitle: "' + DEAD + '"\n---\n\nText ' + LIVE + "\n",
    compiles: false,
  },
  {
    name: "thematic breaks around YAML-looking prose",
    text: "---\n\nNote: see " + LIVE + "\n\n---\n\nEnd\n",
  },
  {
    name: "standalone highlight",
    text: "Text {==only==} and " + LIVE + "\n",
    components: 2,
    spans: 2,
  },
  {
    name: "highlight then suggestion",
    text: '{==x==}{++check++}{id="s1" by="ed" at="2026-04-28T12:00:00Z"} and ' + LIVE + "\n",
    components: 3,
    spans: 3,
  },
  { name: "highlight with code holding an opener", text: "{==a `{==` b==}" + LIVE + "\n" },
  {
    name: "backticks in separate expressions",
    text: '{"`"} Text ' + LIVE + ' {"`"}\n',
    rfmMissesLive: true,
  },
  {
    name: "image alt text",
    text: "![Text " + LIVE + "](http://example.com/a.png)\n",
    components: 1,
  },
  {
    name: "single-quoted link title",
    text: "[link](http://example.com '" + LIVE + "')\n",
    components: 1,
  },
  {
    name: "double-quoted link title",
    text: '[link](http://example.com "' + LIVE + '")\n',
    components: 1,
  },
  { name: "thematic break after text", text: "Intro\n\n---\ntitle: x\n---\n\nText " + LIVE + "\n" },
];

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
