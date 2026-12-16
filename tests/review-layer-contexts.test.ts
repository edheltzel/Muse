import { describe, expect, test } from "bun:test";
import { compile } from "@mdx-js/mdx";
import { extractRoughdraftReviewIndex, validateRoughdraftMarkdown } from "../vendor/rfm/src/index";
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
  { name: "thematic break after text", text: "Intro\n\n---\ntitle: x\n---\n\nText " + LIVE + "\n" },
];

describe("review marks in every context", () => {
  for (const context of contexts) {
    for (const [eolName, convert] of eols) {
      test(context.name + " (" + eolName + ")", async () => {
        const text = convert(context.text);
        const lifted = liftReviewLayer(text);
        const live = text.split("{>>live<<}{#l1}").length - 1;
        expect(lifted.spans).toHaveLength(live);
        for (const span of lifted.spans) expect(span.raw).toContain("live");
        if (text.includes(DEAD)) expect(lifted.source).toContain(DEAD);
        const index = extractRoughdraftReviewIndex(text).items.filter((item) => item.id === "l1");
        expect(index).toHaveLength(context.rfmMissesLive ? 0 : live);
        if (context.compiles !== false) expect(await compiles(lifted.source)).toBe(true);
        expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
      });
    }
  }

  test("every context validates in RFM or only has diagnostics, never throws", () => {
    for (const context of contexts)
      expect(() => validateRoughdraftMarkdown(context.text)).not.toThrow();
  });
});
