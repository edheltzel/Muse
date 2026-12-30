import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { parse as parseYaml } from "yaml";

import { extractRoughdraftReviewIndex } from "../../../../vendor/rfm/src/index";

export type ReviewSpanKind = "comment" | "highlight" | "addition" | "deletion" | "substitution";

export interface ReviewSpan {
  kind: ReviewSpanKind;
  raw: string;
  placeholder: "component" | "anchor";
  origin: number;
  at: number;
  length: number;
  fieldAt?: number;
}

export type ReviewSourceFormat = "md" | "mdx";

export function reviewSourceFormat(pathOrFormat: string): ReviewSourceFormat {
  return /(?:^|\.)(?:md|markdown)$/i.test(pathOrFormat) ? "md" : "mdx";
}

export interface LiftedReviewLayer {
  source: string;
  spans: ReviewSpan[];
  endmatter: string;
  tag: string;
}

interface MdNode {
  type: string;
  children?: MdNode[];
  value?: string;
  name?: string | null;
  url?: string;
  title?: string | null;
  alt?: string | null;
  depth?: number;
  ordered?: boolean | null;
  spread?: boolean | null;
  start?: number | null;
  lang?: string | null;
  meta?: string | null;
  identifier?: string;
  attributes?: unknown;
  referenceType?: string;
  position?: { start: { offset?: number }; end: { offset?: number } };
}

interface Range {
  start: number;
  end: number;
}

const SNAPSHOTS = new WeakMap<LiftedReviewLayer, { source: string; meta: string }>();

function metaOf(lifted: LiftedReviewLayer): string {
  return JSON.stringify([lifted.spans, lifted.endmatter, lifted.tag]);
}
const PLACEHOLDER_BASE = "MuseReview";
const ENDMATTER_DELIMITER = /\n---[ \t]*\r?\n/g;
const FRONTMATTER = /^---[ \t]*\r?\n(?![ \t]*\r?\n)([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;
const ROUGH_MARK =
  /\{>>[\s\S]*?<<\}|\{\+\+[\s\S]*?\+\+\}|\{--[\s\S]*?--\}|\{~~[\s\S]*?~>[\s\S]*?~~\}|\{==[\s\S]*?==\}/g;
const ROUGH_METADATA =
  /\{#[A-Za-z][A-Za-z0-9_-]*\}|\{@[\s\S]*?@\}|\{\s*[A-Za-z][A-Za-z0-9_-]*="(?:[^"\\\r\n]|\\.)*"(?:\s+[A-Za-z][A-Za-z0-9_-]*="(?:[^"\\\r\n]|\\.)*")*\s*\}/y;
const BLOCK_CODE = new Set(["code", "yaml", "html", "mdxFlowExpression", "mdxjsEsm"]);
const FENCE_ONLY = /(?:^|\n)[ \t>]*(?:`{3,}|~{3,})[ \t]*$/;
const HIGHLIGHT = /\{==[\s\S]*?==\}/g;
const STRING_NODES = new Set(["image", "imageReference", "definition"]);
const TAIL_STRING_NODES = new Set(["link"]);
const FENCED_CODE = /^(?:`{3,}|~{3,})/;
const PROTECTED_LEAVES = new Set([
  "code",
  "inlineCode",
  "html",
  "yaml",
  "mdxFlowExpression",
  "mdxTextExpression",
  "mdxjsEsm",
]);
const JSX_ELEMENTS = new Set(["mdxJsxFlowElement", "mdxJsxTextElement"]);

/** Endmatter keys Muse adds next to RFM's `comments` and `suggestions`. */
export const MUSE_KEYS: ReadonlySet<string> = new Set(["answers", "checklist", "decisions", "muse"]);

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function hasDocumentLevelComment(parsed: Record<string, unknown>): boolean {
  if (!isPlainObject(parsed.comments)) return false;
  return Object.values(parsed.comments).some(
    (entry) =>
      isPlainObject(entry) &&
      typeof entry.body === "string" &&
      typeof entry.by === "string" &&
      typeof entry.at === "string" &&
      !entry.re,
  );
}

function isMuseEndmatter(parsed: Record<string, unknown>): boolean {
  const entries = Object.entries(parsed);
  return (
    entries.every(([key]) => MUSE_KEYS.has(key) || key === "comments" || key === "suggestions") &&
    entries.some(([key, value]) => MUSE_KEYS.has(key) && isPlainObject(value))
  );
}

interface SplitEndmatter {
  body: string;
  endmatter: string;
  parsed?: Record<string, unknown>;
}

export function splitReviewEndmatter(text: string): SplitEndmatter {
  return splitEndmatter(text, frontmatterLength(text));
}

function splitEndmatter(text: string, bodyStart: number): SplitEndmatter {
  const last = [...text.matchAll(ENDMATTER_DELIMITER)].at(-1);
  if (!last || last.index === undefined || last.index < bodyStart)
    return { body: text, endmatter: "" };

  const raw = text.slice(last.index);
  const before = text.slice(0, last.index);
  let parsed: unknown;
  try {
    parsed = parseYaml(raw.replace(/^\n---[ \t]*\r?\n/, ""));
  } catch {
    return { body: text, endmatter: "" };
  }
  if (!isPlainObject(parsed)) return { body: text, endmatter: "" };
  const accept = (): SplitEndmatter => {
    // Roughdraft does not see a block that holds only Muse keys, so a comment
    // added there lands in a second block below it.
    const above = splitEndmatter(before, bodyStart);
    return above.parsed && Object.keys(above.parsed).every((key) => MUSE_KEYS.has(key))
      ? { body: above.body, endmatter: above.endmatter + raw, parsed: { ...above.parsed, ...(parsed as object) } }
      : { body: before, endmatter: raw, parsed: parsed as Record<string, unknown> };
  };
  if (isMuseEndmatter(parsed)) return accept();
  if (!("comments" in parsed || "suggestions" in parsed)) return { body: text, endmatter: "" };
  if (!before.includes("{#") && !hasDocumentLevelComment(parsed))
    return { body: text, endmatter: "" };
  return accept();
}

export function frontmatterLength(text: string): number {
  const bom = text.startsWith("\uFEFF") ? 1 : 0;
  const match = FRONTMATTER.exec(text.slice(bom));
  if (!match) return 0;
  try {
    return isPlainObject(parseYaml(match[1] ?? "")) ? bom + match[0].length : 0;
  } catch {
    return 0;
  }
}

function pickTag(text: string): string {
  let index = 1;
  while (text.includes(PLACEHOLDER_BASE + index)) index += 1;
  return PLACEHOLDER_BASE + index;
}

function blankOutFrontmatter(body: string, length: number): string {
  return body.slice(0, length).replace(/[^\r\n]/g, " ") + body.slice(length);
}

function shiftOffsets(node: MdNode, by: number): void {
  if (node.position) {
    if (node.position.start.offset !== undefined) node.position.start.offset += by;
    if (node.position.end.offset !== undefined) node.position.end.offset += by;
  }
  for (const child of node.children ?? []) shiftOffsets(child, by);
}

function parseWith(text: string, mdx: boolean): MdNode {
  const bom = text.startsWith("\uFEFF") ? 1 : 0;
  const processor = mdx ? unified().use(remarkParse).use(remarkMdx) : unified().use(remarkParse);
  const tree = processor.parse(text.slice(bom)) as unknown as MdNode;
  if (bom) shiftOffsets(tree, bom);
  return tree;
}

function parseTree(text: string, format: ReviewSourceFormat): MdNode {
  if (format === "md") return parseWith(text, false);
  try {
    return parseWith(text, true);
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error("Cannot lift review marks: the document is not valid MDX (" + reason + ")");
  }
}

function offsets(node: MdNode): Range | null {
  const start = node.position?.start.offset;
  const end = node.position?.end.offset;
  return start === undefined || end === undefined ? null : { start, end };
}

function isFenced(text: string, own: Range): boolean {
  return FENCED_CODE.test(text.slice(own.start, own.end));
}

function collectQuotedFences(node: MdNode, body: string, into: Range[], inQuote = false): void {
  const own = offsets(node);
  if (own && inQuote && node.type === "code" && isFenced(body, own)) into.push(own);
  for (const child of node.children ?? [])
    collectQuotedFences(child, body, into, inQuote || node.type === "blockquote");
}

function collectFlowHtml(node: MdNode, into: Range[], parentType = "root"): void {
  const own = offsets(node);
  if (own && node.type === "html" && FLOW_PARENTS.has(parentType)) into.push(own);
  for (const child of node.children ?? []) collectFlowHtml(child, into, node.type);
}

function collectPlainCode(
  node: MdNode,
  body: string,
  into: Range[],
  format: ReviewSourceFormat,
  inQuote = false,
): void {
  const own = offsets(node);
  if (own && node.type === "inlineCode") into.push(own);
  if (own && node.type === "code") {
    const fenced = isFenced(body, own);
    if (fenced ? !inQuote : format === "md") into.push(own);
  }
  for (const child of node.children ?? [])
    collectPlainCode(child, body, into, format, inQuote || node.type === "blockquote");
}

interface StringField extends Range {
  anchorAt: number;
  block: boolean;
  prefix: string;
}

interface TreeFacts {
  guarded: Array<Range & { block?: boolean; closed?: boolean; html?: boolean }>;
  strings: Array<Range & { anchorAt: number; block: boolean; nodeStart: number }>;
}

function jsxTagRanges(node: MdNode, own: Range, text: string): Range[] | null {
  let from = own.start + 1 + (node.name ? node.name.length : 0);
  const attributes = Array.isArray(node.attributes) ? (node.attributes as MdNode[]) : [];
  for (const attribute of attributes) {
    const end = offsets(attribute)?.end;
    if (end !== undefined) from = Math.max(from, end);
  }
  const openEnd = text.indexOf(">", from);
  if (openEnd === -1 || openEnd >= own.end) return null;
  if (
    text
      .slice(own.start + 1, openEnd + 1)
      .trimEnd()
      .endsWith("/>")
  )
    return null;
  const closeStart = text.lastIndexOf("</", own.end);
  if (closeStart <= openEnd) return null;
  return [
    { start: own.start, end: openEnd + 1 },
    { start: closeStart, end: own.end },
  ];
}

const FLOW_PARENTS = new Set(["root", "blockquote", "listItem", "footnoteDefinition"]);

function collectFacts(
  node: MdNode,
  facts: TreeFacts,
  text: string,
  inQuote = false,
  parentType = "root",
): void {
  const own = offsets(node);
  if (own) {
    if (inQuote && node.type === "code" && isFenced(text, own)) {
      facts.strings.push({ ...own, anchorAt: own.end, block: true, nodeStart: own.start });
      return;
    }
    if (node.type === "linkReference") {
      facts.strings.push({ ...own, anchorAt: own.end, block: false, nodeStart: own.start });
      return;
    }
    if (PROTECTED_LEAVES.has(node.type)) {
      const flowHtml = node.type === "html" && FLOW_PARENTS.has(parentType);
      facts.guarded.push({
        ...own,
        block: node.type === "html" ? flowHtml : BLOCK_CODE.has(node.type),
        html: flowHtml,
      });
      return;
    }
    if (STRING_NODES.has(node.type)) {
      facts.strings.push({
        ...own,
        anchorAt: own.end,
        block: node.type === "definition",
        nodeStart: own.start,
      });
      return;
    }
    if (TAIL_STRING_NODES.has(node.type)) {
      const lastChild = node.children?.at(-1);
      const tailStart = (lastChild && offsets(lastChild)?.end) ?? own.start;
      facts.strings.push({
        start: tailStart,
        end: own.end,
        anchorAt: own.end,
        block: false,
        nodeStart: own.start,
      });
    }
    if (JSX_ELEMENTS.has(node.type)) {
      const tags = jsxTagRanges(node, own, text);
      if (!tags) {
        facts.guarded.push(own);
        return;
      }
      facts.guarded.push(...tags);
    }
  }
  for (const child of node.children ?? [])
    collectFacts(child, facts, text, inQuote || node.type === "blockquote", node.type);
}

interface Kept {
  original: number;
  stripped: number;
  length: number;
}

function stripMarks(text: string, marks: Range[]): { stripped: string; kept: Kept[] } {
  const kept: Kept[] = [];
  let stripped = "";
  let cursor = 0;
  for (const mark of marks) {
    if (mark.start > cursor) {
      kept.push({ original: cursor, stripped: stripped.length, length: mark.start - cursor });
      stripped += text.slice(cursor, mark.start);
    }
    cursor = Math.max(cursor, mark.end);
  }
  kept.push({ original: cursor, stripped: stripped.length, length: text.length - cursor });
  stripped += text.slice(cursor);
  return { stripped, kept };
}

function originalChar(kept: Kept[], position: number): number {
  let low = 0;
  let high = kept.length - 1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    const piece = kept[middle] as Kept;
    if (position < piece.stripped) high = middle - 1;
    else if (position >= piece.stripped + piece.length) low = middle + 1;
    else return piece.original + position - piece.stripped;
  }
  const last = kept.at(-1);
  return last ? last.original + last.length : position;
}

interface Locator<T extends Range> {
  items: T[];
  reach: number[];
}

function locator<T extends Range>(ranges: T[]): Locator<T> {
  const items = [...ranges].sort((left, right) => left.start - right.start);
  const reach: number[] = [];
  let furthest = -Infinity;
  for (const item of items) {
    furthest = Math.max(furthest, item.end);
    reach.push(furthest);
  }
  return { items, reach };
}

function locate<T extends Range>(index: Locator<T>, position: number): T | undefined {
  let low = 0;
  let high = index.items.length - 1;
  let found = -1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if ((index.items[middle] as T).start <= position) {
      found = middle;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  for (let at = found; at >= 0 && (index.reach[at] as number) > position; at -= 1) {
    const item = index.items[at] as T;
    if (position < item.end) return item;
  }
  return undefined;
}

function mapStart(kept: Kept[], position: number): number {
  return originalChar(kept, position);
}

function mapEnd(kept: Kept[], position: number): number {
  return position <= 0 ? 0 : originalChar(kept, position - 1) + 1;
}

function roughMarks(body: string, from: number): Range[] {
  const found: Range[] = [];
  ROUGH_MARK.lastIndex = from;
  for (let match = ROUGH_MARK.exec(body); match; match = ROUGH_MARK.exec(body)) {
    let end = match.index + match[0].length;
    if (!match[0].startsWith("{==")) {
      ROUGH_METADATA.lastIndex = end;
      const metadata = ROUGH_METADATA.exec(body);
      if (metadata) end += metadata[0].length;
    }
    found.push({ start: match.index, end });
    ROUGH_MARK.lastIndex = end;
  }
  return found;
}

function absorbMarks(marks: Range[], position: number): number {
  let end = position;
  for (const mark of marks) if (mark.start === end) end = mark.end;
  return end;
}

function sameRanges(left: Range[], right: Range[]): boolean {
  return (
    left.length === right.length &&
    left.every(
      (range, index) => range.start === right[index]?.start && range.end === right[index]?.end,
    )
  );
}

function containerPrefix(body: string, nodeStart: number): string {
  const lineStart = body.lastIndexOf("\n", nodeStart - 1) + 1;
  return body.slice(lineStart, nodeStart).replace(/[^>\s]/g, " ");
}

interface Settled {
  htmlBlocks: Range[];
  marks: Range[];
  guarded: Range[];
  strings: StringField[];
}

function settle(
  text: string,
  body: string,
  frontmatter: number,
  format: ReviewSourceFormat,
  initial: Range[],
  noHighlight: Range[] = [],
): Settled {
  const clean = blankOutFrontmatter(body, frontmatter);
  let marks = initial;
  for (let round = 0; round < 8; round += 1) {
    const { stripped, kept } = stripMarks(clean, marks);
    const facts: TreeFacts = { guarded: [], strings: [] };
    collectFacts(parseTree(stripped, format), facts, stripped);
    const guarded: Range[] = [{ start: 0, end: frontmatter }];
    const htmlBlocks: Range[] = [];
    for (const range of facts.guarded) {
      if (range.end <= range.start) continue;
      if (range.html)
        htmlBlocks.push({ start: mapStart(kept, range.start), end: mapEnd(kept, range.end) });
      const closed = FENCE_ONLY.test(stripped.slice(range.start, range.end));
      const end = mapEnd(kept, range.end);
      guarded.push({
        start: mapStart(kept, range.start),
        end: range.block && !closed ? absorbMarks(marks, end) : end,
      });
    }
    const strings: StringField[] = facts.strings.map((field) => ({
      start: mapStart(kept, field.start),
      end: field.block ? absorbMarks(marks, mapEnd(kept, field.end)) : mapEnd(kept, field.end),
      anchorAt: mapEnd(kept, field.anchorAt),
      block: field.block,
      prefix: field.block ? containerPrefix(body, mapStart(kept, field.nodeStart)) : "",
    }));
    const guardIndex = locator(guarded);
    const next = candidateRanges(blank(text, guarded), body, frontmatter, noHighlight).filter(
      (range) => !inside(range.start, guardIndex),
    );
    if (sameRanges(next, marks)) return { marks, guarded, strings, htmlBlocks };
    marks = next;
  }
  throw new Error("Cannot lift review marks: the marks did not settle against the document");
}

function blank(text: string, ranges: Range[]): string {
  const parts: string[] = [];
  let cursor = 0;
  for (const range of [...ranges].sort((left, right) => left.start - right.start)) {
    const start = Math.max(range.start, cursor);
    if (range.end <= start) continue;
    parts.push(text.slice(cursor, start), text.slice(start, range.end).replace(/[^\r\n]/g, " "));
    cursor = range.end;
  }
  parts.push(text.slice(cursor));
  return parts.join("");
}

function candidateRanges(
  visible: string,
  body: string,
  from: number,
  noHighlight: Range[] = [],
): Range[] {
  const items = extractRoughdraftReviewIndex(visible)
    .items.filter(
      (item) =>
        item.endOffset > item.offset && item.offset >= from && item.endOffset <= body.length,
    )
    .map((item) => ({ start: item.offset, end: item.endOffset }))
    .sort((left, right) => left.start - right.start);

  const ranges: Range[] = [];
  for (const item of items) {
    const previous = ranges.at(-1);
    if (!previous || item.start >= previous.end) ranges.push(item);
  }

  const unclaimed = blank(visible, [...ranges, ...noHighlight]);
  HIGHLIGHT.lastIndex = from;
  for (let match = HIGHLIGHT.exec(unclaimed); match; match = HIGHLIGHT.exec(unclaimed)) {
    if (match.index >= body.length) break;
    const start = match.index;
    const end = start + match[0].length;
    const paired = ranges.findIndex(
      (range) => range.start === end && body.startsWith("{>>", range.start),
    );
    if (paired !== -1) {
      ranges[paired] = { start, end: ranges[paired]?.end ?? end };
    } else if (!ranges.some((range) => start < range.end && end > range.start)) {
      ranges.push({ start, end });
    }
  }
  ranges.sort((left, right) => left.start - right.start);

  const result: Range[] = [];
  for (const range of ranges) {
    const previous = result.at(-1);
    if (previous && range.start < previous.end) continue;
    let start = range.start;
    let slashes = 0;
    while (body[start - 1 - slashes] === "\\") slashes += 1;
    if (slashes % 2 === 1 && start - 1 >= (previous?.end ?? from)) start -= 1;
    result.push({ start, end: range.end });
  }
  return result;
}

function kindOf(raw: string): ReviewSpanKind {
  const marker = raw.replace(/^\\/, "").slice(0, 3);
  if (marker === "{==") return "highlight";
  if (marker === "{>>") return "comment";
  if (marker === "{++") return "addition";
  if (marker === "{--") return "deletion";
  return "substitution";
}

function inside(position: number, ranges: Range[] | Locator<Range>): boolean {
  return locate(Array.isArray(ranges) ? locator(ranges) : ranges, position) !== undefined;
}

function markLabel(raw: string, index: number): string {
  return (
    /\{#([A-Za-z][\w-]*)\}/.exec(raw)?.[1] ?? /\bid="([^"]*)"/.exec(raw)?.[1] ?? "#" + (index + 1)
  );
}

function refuse(body: string, marks: Range[], spans: ReviewSpan[], position: number): Error {
  let best = 0;
  let distance = Infinity;
  spans.forEach((span, index) => {
    const gap = Math.abs(span.at - position);
    if (gap < distance) {
      distance = gap;
      best = index;
    }
  });
  const line = body.slice(0, marks[best]?.start ?? 0).split("\n").length;
  return new Error(
    "Cannot lift review marks: review mark " +
      markLabel(spans[best]?.raw ?? "", best) +
      " at line " +
      line +
      " can't be placed safely here",
  );
}

interface Signature {
  text: string;
  at: number;
}

function labelOf(node: MdNode, definitions: Map<string, string>): string {
  const resolved = (): string => definitions.get(node.identifier ?? "") ?? "?" + node.identifier;
  switch (node.type) {
    case "heading":
      return "heading:" + node.depth;
    case "list":
      return "list:" + node.ordered + ":" + node.start + ":" + node.spread;
    case "listItem":
      return "listItem:" + node.spread;
    case "code":
      return "code:" + node.lang + ":" + node.meta + ":" + node.value;
    case "inlineCode":
    case "html":
    case "mdxjsEsm":
    case "mdxFlowExpression":
    case "mdxTextExpression":
    case "yaml":
      return node.type + ":" + node.value;
    case "link":
      return "link:" + node.url + ":" + node.title;
    case "image":
      return "image:" + node.url + ":" + node.alt + ":" + node.title;
    case "linkReference":
      return "linkReference:" + resolved();
    case "imageReference":
      return "imageReference:" + resolved() + ":" + node.alt;
    case "definition":
      return "definition:" + node.identifier + ":" + node.url + ":" + node.title;
    case "mdxJsxFlowElement":
    case "mdxJsxTextElement":
      return (
        node.type +
        ":" +
        node.name +
        ":" +
        JSON.stringify(node.attributes, (key, value: unknown) =>
          key === "position" || key === "data" ? undefined : value,
        )
      );
    default:
      return node.type;
  }
}

function signatureOf(
  clean: string,
  format: ReviewSourceFormat,
  tag: string,
): { entries: Signature[]; count: number } {
  const tree = parseTree(clean, format);
  const definitions = new Map<string, string>();
  const find = (node: MdNode): void => {
    if (node.type === "definition" && node.identifier) {
      definitions.set(node.identifier, JSON.stringify([node.url, node.title ?? null]));
    }
    for (const child of node.children ?? []) find(child);
  };
  find(tree);
  const pure = new RegExp("^\\s*<" + tag + ' n="\\d+" />\\s*$');
  const isComponent = (node: MdNode): boolean =>
    ((node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement") &&
      node.name === tag) ||
    (node.type === "html" && pure.test(node.value ?? ""));
  let count = 0;
  const walk = (parent: MdNode, out: Signature[]): void => {
    const kids: MdNode[] = [];
    for (const child of parent.children ?? []) {
      if (isComponent(child)) {
        count += 1;
        continue;
      }
      const last = kids.at(-1);
      if (child.type === "text" && last?.type === "text") {
        kids[kids.length - 1] = { ...last, value: (last.value ?? "") + (child.value ?? "") };
      } else {
        kids.push(child);
      }
    }
    kids.forEach((child, index) => {
      const at = child.position?.start.offset ?? 0;
      if (child.type === "text") {
        let value = (child.value ?? "").replace(/[ \t]*\r?\n[ \t]*/g, "\n");
        if (index === 0) value = value.trimStart();
        if (index === kids.length - 1) value = value.trimEnd();
        if (value) out.push({ text: "text:" + value, at });
        return;
      }
      const inner: Signature[] = [];
      const before = count;
      walk(child, inner);
      if (child.type === "paragraph" && inner.length === 0 && count > before) return;
      out.push({ text: labelOf(child, definitions) + "(", at }, ...inner, { text: ")", at });
    });
  };
  const entries: Signature[] = [];
  walk(tree, entries);
  return { entries, count };
}

function verify(
  body: string,
  marks: Range[],
  lifted: LiftedReviewLayer,
  format: ReviewSourceFormat,
): void {
  const baseline = stripMarks(body, marks).stripped;
  const baselineFrontmatter = frontmatterLength(baseline);
  const liftedFrontmatter = frontmatterLength(lifted.source);
  const expected = signatureOf(
    blankOutFrontmatter(baseline, baselineFrontmatter),
    format,
    lifted.tag,
  );
  expected.entries.unshift({
    text: "frontmatter:" + baseline.slice(0, baselineFrontmatter),
    at: 0,
  });
  let actual: { entries: Signature[]; count: number };
  try {
    actual = signatureOf(blankOutFrontmatter(lifted.source, liftedFrontmatter), format, lifted.tag);
  } catch {
    throw refuse(body, marks, lifted.spans, 0);
  }
  actual.entries.unshift({
    text: "frontmatter:" + lifted.source.slice(0, liftedFrontmatter),
    at: 0,
  });
  const length = Math.max(expected.entries.length, actual.entries.length);
  for (let index = 0; index < length; index += 1) {
    if (expected.entries[index]?.text !== actual.entries[index]?.text) {
      throw refuse(body, marks, lifted.spans, actual.entries[index]?.at ?? lifted.source.length);
    }
  }
  if (actual.count !== lifted.spans.length) throw refuse(body, marks, lifted.spans, 0);
}

function build(
  body: string,
  endmatter: string,
  tag: string,
  marks: Range[],
  strings: StringField[],
): LiftedReviewLayer {
  const eol = body.includes("\r\n") ? "\r\n" : "\n";

  const stringIndex = locator(strings);
  const spans: ReviewSpan[] = [];
  const pending: Array<{ index: number; at: number; block: boolean; prefix: string }> = [];
  let out = "";
  let cursor = 0;

  const component = (index: number): string => "<" + tag + ' n="' + index + '" />';
  const advance = (to: number): void => {
    for (;;) {
      const next = pending[0];
      if (!next || next.at > to) break;
      out += body.slice(cursor, next.at);
      cursor = Math.max(cursor, next.at);
      while (pending[0] && pending[0].at === next.at) {
        const anchor = pending.shift() as (typeof pending)[number];
        const piece = anchor.block
          ? eol + anchor.prefix.trimEnd() + eol + anchor.prefix + component(anchor.index)
          : component(anchor.index);
        const span = spans[anchor.index] as ReviewSpan;
        span.at = out.length;
        span.length = piece.length;
        out += piece;
      }
    }
    out += body.slice(cursor, to);
    cursor = Math.max(cursor, to);
  };

  for (const range of marks) {
    const raw = body.slice(range.start, range.end);
    const field = locate(stringIndex, range.start);
    advance(range.start);
    const index = spans.length;
    if (field) {
      spans.push({
        kind: kindOf(raw),
        raw,
        origin: range.start,
        placeholder: "anchor",
        at: 0,
        length: 0,
        fieldAt: out.length,
      });
      const at = Math.max(field.anchorAt, range.end);
      const slot = pending.findIndex((item) => item.at > at);
      pending.splice(slot === -1 ? pending.length : slot, 0, {
        index,
        at,
        block: field.block,
        prefix: field.prefix,
      });
    } else {
      const piece = component(index);
      spans.push({
        kind: kindOf(raw),
        raw,
        origin: range.start,
        placeholder: "component",
        at: out.length,
        length: piece.length,
      });
      out += piece;
    }
    cursor = range.end;
  }
  advance(body.length);

  return { source: out, spans, endmatter, tag };
}

export function liftReviewLayer(text: string, pathOrFormat: string = "mdx"): LiftedReviewLayer {
  const format = reviewSourceFormat(pathOrFormat);
  const tag = pickTag(text);
  const frontmatter = frontmatterLength(text);
  const { body, endmatter } = splitEndmatter(text, frontmatter);
  const clean = blankOutFrontmatter(body, frontmatter);
  const frontmatterRange: Range[] = [{ start: 0, end: frontmatter }];

  const plainCode: Range[] = [...frontmatterRange];
  collectPlainCode(parseWith(clean, false), body, plainCode, format);

  const noHighlight: Range[] = [];
  collectQuotedFences(parseWith(clean, false), body, noHighlight);

  if (format === "md") {
    const blocks: Range[] = [];
    collectFlowHtml(parseWith(clean, false), blocks);
    const hit = candidateRanges(blank(text, plainCode), body, frontmatter).find((range) =>
      blocks.some((block) => range.start >= block.start && range.end <= block.end),
    );
    if (hit) {
      throw new Error(
        "Cannot lift review marks: review mark " +
          markLabel(body.slice(hit.start, hit.end), 0) +
          " at line " +
          body.slice(0, hit.start).split("\n").length +
          " is inside an HTML block and can't be placed safely here",
      );
    }
  }

  const attempt = (initial: Range[]): { key: string; lifted: LiftedReviewLayer } => {
    const { marks, strings, htmlBlocks } = settle(
      text,
      body,
      frontmatter,
      format,
      initial,
      noHighlight,
    );
    const hidden = candidateRanges(blank(text, plainCode), body, frontmatter).find(
      (range) =>
        htmlBlocks.some((block) => range.start >= block.start && range.start < block.end) &&
        !marks.some(
          (mark) =>
            mark.end === range.end &&
            body.slice(mark.start, mark.start + 3) === body.slice(range.start, range.start + 3),
        ),
    );
    if (hidden) {
      const raw = body.slice(hidden.start, hidden.end);
      throw new Error(
        "Cannot lift review marks: review mark " +
          markLabel(raw, 0) +
          " at line " +
          body.slice(0, hidden.start).split("\n").length +
          " is inside an HTML block and can't be placed safely here",
      );
    }
    const lifted = build(body, endmatter, tag, marks, strings);
    verify(body, marks, lifted, format);
    return { key: JSON.stringify(marks), lifted };
  };
  const finish = (lifted: LiftedReviewLayer): LiftedReviewLayer => {
    SNAPSHOTS.set(lifted, { source: lifted.source, meta: metaOf(lifted) });
    return lifted;
  };

  const protectedStart = candidateRanges(blank(text, plainCode), body, frontmatter);
  let settledProtected = true;
  let failure: unknown;
  try {
    settle(text, body, frontmatter, format, protectedStart, noHighlight);
  } catch (error) {
    settledProtected = false;
    failure = error;
  }
  if (settledProtected) return finish(attempt(protectedStart).lifted);

  const passing = new Map<string, LiftedReviewLayer>();
  const tried = new Set<string>();
  for (const initial of [
    candidateRanges(blank(text, frontmatterRange), body, frontmatter),
    roughMarks(body, frontmatter),
  ]) {
    try {
      const outcome = attempt(initial);
      passing.set(outcome.key, outcome.lifted);
    } catch (error) {
      failure ??= error;
      tried.add(String(error));
    }
  }
  if (passing.size === 1) return finish([...passing.values()][0] as LiftedReviewLayer);
  if (passing.size > 1) {
    throw new Error(
      "Cannot lift review marks: the marks are ambiguous (two readings of the document both pass)",
    );
  }
  throw failure;
}

export function restoreReviewLayer(source: string, lifted: LiftedReviewLayer): string {
  const snapshot = SNAPSHOTS.get(lifted);
  if (snapshot === undefined) {
    throw new Error("review layer was not produced by liftReviewLayer in this process");
  }
  if (source !== snapshot.source) {
    throw new Error("review marks can only be restored into the unchanged lifted source");
  }
  if (metaOf(lifted) !== snapshot.meta) {
    throw new Error("review layer metadata was modified after lifting");
  }
  const seen = new Set<number>();
  let count = 0;
  const pattern = new RegExp("<" + lifted.tag + ' n="(\\d+)" />', "g");
  const anchored = lifted.spans.some((span) => span.placeholder === "anchor");
  const body = source.replace(pattern, (match, digits: string) => {
    const index = Number(digits);
    const span = lifted.spans[index];
    count += 1;
    if (!span) throw new Error("review placeholder " + index + " has no recorded span");
    if (seen.has(index)) throw new Error("review placeholder " + index + " appears more than once");
    seen.add(index);
    return anchored ? match : span.raw;
  });
  if (count !== lifted.spans.length) {
    throw new Error("expected " + lifted.spans.length + " review placeholders, found " + count);
  }
  if (!anchored) return body + lifted.endmatter;
  const edits: Array<{ at: number; length: number; text: string; index: number }> = [];
  lifted.spans.forEach((span, index) => {
    if (span.placeholder === "anchor") {
      edits.push({ at: span.at, length: span.length, text: "", index });
      edits.push({ at: span.fieldAt ?? span.at, length: 0, text: span.raw, index });
    } else {
      edits.push({ at: span.at, length: span.length, text: span.raw, index });
    }
  });
  edits.sort(
    (left, right) =>
      right.at - left.at ||
      Number(right.length > 0) - Number(left.length > 0) ||
      right.index - left.index,
  );
  let restored = source;
  for (const edit of edits) {
    restored = restored.slice(0, edit.at) + edit.text + restored.slice(edit.at + edit.length);
  }
  return restored + lifted.endmatter;
}
