export const MARK = '{>>check<<}{id="c1" by="ed" at="2026-04-28T12:00:00Z"}';
export const LIVE = "{>>live<<}{#l1}";
export const DEAD = "{>>dead<<}{#d1}";

export interface ContextCase {
  name: string;
  text: string;
  compiles?: boolean;
  rfmMissesLive?: boolean;
  components?: number;
  spans?: number;
}

export const contexts: ContextCase[] = [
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
    text: "> > ~~~md\n> > " + LIVE + "\n> > ~~~\n> Text " + LIVE + "\n",
  },
  {
    name: "backtick fence in a nested blockquote",
    text: "> > ```md\n> > " + DEAD + "\n> > ```\n> Text " + LIVE + "\n",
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
  { name: "reference link", text: "[x][ref]\n\n[ref]: /url\n\nText " + LIVE + "\n" },
  { name: "definition in a list item", text: "- [ref]: /url\n  next " + LIVE + "\n" },
  { name: "definition in a blockquote", text: "> [ref]: /url\n> next " + LIVE + "\n" },
  { name: "fence inside JSX", text: "<Box>\n~~~\n" + DEAD + "\n~~~\n\nText " + LIVE + "\n\n</Box>\n" },
  { name: "inline link", text: "[a](http://example.com/p 'title') " + LIVE + "\n" },
  { name: "thematic break after text", text: "Intro\n\n---\ntitle: x\n---\n\nText " + LIVE + "\n" },
];
