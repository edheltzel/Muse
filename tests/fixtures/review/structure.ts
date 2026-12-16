import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import { unified } from "unified";

interface Node {
  type: string;
  name?: string;
  url?: string;
  children?: Node[];
}

const KEPT = new Set(["list", "listItem", "blockquote", "link", "image", "definition"]);

export function structure(source: string, tag: string): string[] | null {
  let tree: Node;
  try {
    tree = unified().use(remarkParse).use(remarkMdx).parse(source) as unknown as Node;
  } catch {
    return null;
  }
  const out: string[] = [];
  const walk = (node: Node): void => {
    if (node.name === tag) return;
    if (KEPT.has(node.type)) out.push(node.type + (node.url === undefined ? "" : ":" + node.url));
    for (const child of node.children ?? []) walk(child);
  };
  walk(tree);
  return out;
}

export interface SyntaxMap {
  inside: Array<[number, number]>;
  closed: Array<[number, number]>;
  openers: Set<number>;
}

const OPENERS = new Set([
  "code",
  "heading",
  "list",
  "blockquote",
  "thematicBreak",
  "mdxjsEsm",
  "table",
  "html",
  "definition",
  "mdxJsxFlowElement",
  "mdxFlowExpression",
]);

interface Positioned extends Node {
  position?: { start: { offset: number }; end: { offset: number } };
}

export function syntaxMap(source: string): SyntaxMap {
  const map: SyntaxMap = { inside: [], closed: [], openers: new Set() };
  const frontmatter = /^\uFEFF?---[ \t]*\r?\n[\s\S]*?\r?\n---[ \t]*(?:\r?\n|$)/.exec(source);
  if (frontmatter) map.inside.push([0, frontmatter[0].length]);
  let tree: Positioned;
  try {
    tree = unified().use(remarkParse).use(remarkMdx).parse(source) as unknown as Positioned;
  } catch {
    return map;
  }
  const walk = (node: Positioned): void => {
    const own = node.position;
    if (own) {
      if (OPENERS.has(node.type)) map.openers.add(own.start.offset);
      if (node.type === "mdxjsEsm" || node.type === "mdxFlowExpression" || node.type === "mdxTextExpression") {
        map.closed.push([own.start.offset, own.end.offset]);
        return;
      }
      if (node.type === "code" || node.type === "inlineCode" || node.type === "html") {
        map.closed.push([own.start.offset, own.end.offset]);
        return;
      }
      if (node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement") {
        const children = (node.children ?? []) as Positioned[];
        const first = children[0]?.position?.start.offset;
        const last = children.at(-1)?.position?.end.offset;
        if (first === undefined || last === undefined) map.inside.push([own.start.offset, own.end.offset]);
        else map.inside.push([own.start.offset, first], [last, own.end.offset]);
      }
    }
    for (const child of (node.children ?? []) as Positioned[]) walk(child);
  };
  walk(tree);
  return map;
}
