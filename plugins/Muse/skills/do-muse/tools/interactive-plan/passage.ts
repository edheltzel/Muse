import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import { unified } from "unified";

import { parseFrontmatter } from "./mdx-loader";
import { liftReviewLayer, type LiftedReviewLayer, type ReviewSourceFormat } from "./review-layer";
import { visibleMarkText } from "./review-render";

/** A passage as the page sees it: characters of one paragraph, heading, list item or cell. */
export interface Place {
  /** All text of that block, with runs of white space as one space. */
  block: string;
  /** Which one, when several blocks have the same text. */
  nth: number;
  start: number;
  end: number;
}

interface Node {
  type: string;
  value?: string;
  children?: Node[];
  position?: { start: { offset?: number }; end: { offset?: number } };
}

interface Range {
  start: number;
  end: number;
}

const LEAVES = new Set(["paragraph", "heading", "tableCell"]);
/** Formatting that a mark may enclose or sit inside, but never cut. */
const INLINE = new Set(["emphasis", "strong", "delete", "link", "linkReference", "inlineCode", "mdxJsxTextElement"]);
const UNKNOWN = -1;

const spanOf = (node: Node): Range => ({ start: node.position!.start.offset!, end: node.position!.end.offset! });

/** Where each character of a text node stands in the source. Escapes and entities go to `whole`: a mark must not cut them. */
function alignText(value: string, source: string, start: number, end: number, whole: Range[]): number[] | undefined {
  const origins: number[] = [];
  let at = start;
  while (origins.length < value.length) {
    const i = origins.length;
    if (value[i - 1] === "\n") while (at < end && source[at] !== value[i] && /[\s>]/.test(source[at])) at += 1;
    const entity = /^&[#A-Za-z0-9]+;/.exec(source.slice(at, end))?.[0];
    const escape = source[at] === "\\" && source[at + 1] === value[i] && /[!-/:-@[-`{-~]/.test(value[i]);
    if (escape || (entity && !value.startsWith(entity, i))) {
      const from = at;
      at += escape ? 2 : entity!.length;
      whole.push({ start: from, end: at });
      for (const _ of String.fromCodePoint(value.codePointAt(i)!).split("")) origins.push(from);
    } else if (source[at] === value[i]) {
      origins.push(at);
      at += 1;
    } else return undefined;
  }
  return at === end ? origins : undefined;
}

/** Offsets in the lifted text back to offsets in the file. */
function toFile(lifted: LiftedReviewLayer, offset: number): number {
  let shift = 0;
  for (const span of lifted.spans) {
    if (span.at + span.length <= offset) shift = span.origin + span.raw.length - (span.at + span.length);
  }
  return offset + shift;
}

interface Leaf {
  text: string;
  origins: number[];
  inline: Range[];
}

function readLeaf(node: Node, lifted: LiftedReviewLayer, source: string, base: number): Leaf {
  const chars: string[] = [];
  const origins: number[] = [];
  const inline: Range[] = [];
  const add = (text: string, from?: number[]) => {
    for (let i = 0; i < text.length; i += 1) {
      const space = /\s/.test(text[i]);
      if (space && (!chars.length || chars.at(-1) === " ")) continue;
      chars.push(space ? " " : text[i]);
      origins.push(from ? toFile(lifted, from[i] + base) : UNKNOWN);
    }
  };
  const visit = (child: Node) => {
    const { start, end } = spanOf(child);
    const mark = lifted.spans.find((span) => span.at === start + base && span.placeholder === "component");
    if (mark) return add(visibleMarkText(mark));
    if (INLINE.has(child.type)) inline.push({ start: toFile(lifted, start + base), end: toFile(lifted, end + base) });
    if (child.type === "text") {
      const whole: Range[] = [];
      add(child.value!, alignText(child.value!, source, start, end, whole));
      inline.push(...whole.map((range) => ({ start: toFile(lifted, range.start + base), end: toFile(lifted, range.end + base) })));
      return;
    }
    if (child.type === "inlineCode") {
      const from = source.indexOf(child.value!, start);
      return add(child.value!, from < 0 || from > end ? undefined : Array.from(child.value!, (_, i) => from + i));
    }
    if (child.type === "break") return add(" ");
    child.children?.forEach(visit);
  };
  node.children?.forEach(visit);
  if (chars.at(-1) === " ") {
    chars.pop();
    origins.pop();
  }
  return { text: chars.join(""), origins, inline };
}

/** Grow the range until it cuts through no formatting. */
function widen(range: Range, inline: Range[], file: string): Range {
  let { start, end } = range;
  for (let again = true; again;) {
    again = false;
    for (const node of inline) {
      if (end <= node.start || start >= node.end || (start <= node.start && end >= node.end)) continue;
      const before = file.slice(node.start, start);
      const after = file.slice(end, node.end);
      const solid = "`\\&".includes(file[node.start]);
      const inside = start > node.start && end < node.end && (/[^*_~[]/.test(before) || /^[^*_~\]]/.test(after));
      if (inside && !solid) continue;
      start = Math.min(start, node.start);
      end = Math.max(end, node.end);
      again = true;
    }
  }
  return { start, end };
}

function locate(leaves: Leaf[], { block, nth, start, end }: Place, page?: string[]): { leaf: Leaf; start: number; end: number } | undefined {
  if (!(start >= 0 && start < end && end <= block.length)) return undefined;
  const same = leaves.filter((leaf) => leaf.text === block);
  // Text built from data can read the same as text in the file. Then the order says nothing about which one was picked.
  if (same.length) return page && page.filter((text) => text === block).length !== same.length ? undefined : same[nth] && { leaf: same[nth], start, end };
  // Pipe rows are one paragraph in the source but many blocks on the page.
  const holders = leaves.filter((leaf) => leaf.text.includes(block));
  const at = holders[0]?.text.indexOf(block);
  if (holders.length !== 1 || holders[0].text.includes(block, at + 1)) return undefined;
  // A paragraph that the page shows as it is does not hold rows.
  if (page?.includes(holders[0].text)) return undefined;
  return { leaf: holders[0], start: at + start, end: at + end };
}

/** The part of the file a selected passage came from, or undefined when it is not plain document text. `page` holds every text block the page shows. */
export function findPassage(text: string, format: ReviewSourceFormat, place: Place, page?: string[]): Range | undefined {
  const lifted = liftReviewLayer(text, format);
  const { body } = parseFrontmatter(lifted.source);
  const base = lifted.source.length - body.length;
  const parser = unified().use(remarkParse);
  const tree = (format === "mdx" ? parser.use(remarkMdx) : parser).parse(body) as unknown as Node;
  const leaves: Node[] = [];
  const collect = (node: Node) => {
    if (LEAVES.has(node.type)) leaves.push(node);
    else node.children?.forEach(collect);
  };
  collect(tree);
  const read = leaves.map((node) => readLeaf(node, lifted, body, base));
  const found = locate(read, place, page);
  if (!found) return undefined;
  const { leaf, start, end } = found;
  const picked = leaf.origins.slice(start, end);
  if (picked.includes(UNKNOWN)) return undefined;
  return widen({ start: picked[0], end: picked.at(-1)! + 1 }, leaf.inline, text);
}
