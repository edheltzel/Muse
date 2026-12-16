import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { parse as parseYaml } from "yaml";

import { extractRoughdraftReviewIndex } from "../../../../../../vendor/rfm/src/index";

export type ReviewSpanKind = "comment" | "highlight" | "addition" | "deletion" | "substitution";

export interface ReviewSpan {
  kind: ReviewSpanKind;
  raw: string;
  placeholder: "component" | "text";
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
  position?: { start: { offset?: number }; end: { offset?: number } };
}

interface Range {
  start: number;
  end: number;
}

const PLACEHOLDER_BASE = "MuseReview";
const ENDMATTER_DELIMITER = /\n---[ \t]*\r?\n/g;
const FRONTMATTER = /^---[ \t]*\r?\n(?![ \t]*\r?\n)([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;
const ROUGH_MARK =
  /\{>>[\s\S]*?<<\}|\{\+\+[\s\S]*?\+\+\}|\{--[\s\S]*?--\}|\{~~[\s\S]*?~>[\s\S]*?~~\}|\{==[\s\S]*?==\}/g;
const ROUGH_METADATA =
  /\{#[A-Za-z][A-Za-z0-9_-]*\}|\{@[\s\S]*?@\}|\{\s*[A-Za-z][A-Za-z0-9_-]*="(?:[^"\\\r\n]|\\.)*"(?:\s+[A-Za-z][A-Za-z0-9_-]*="(?:[^"\\\r\n]|\\.)*")*\s*\}/y;
const HIGHLIGHT = /\{==[\s\S]*?==\}/g;
const STRING_NODES = new Set(["image", "imageReference", "definition"]);
const TAIL_STRING_NODES = new Set(["link", "linkReference"]);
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

function isPlainObject(value: unknown): value is Record<string, unknown> {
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

function splitEndmatter(text: string, bodyStart: number): { body: string; endmatter: string } {
  const last = [...text.matchAll(ENDMATTER_DELIMITER)].at(-1);
  if (!last || last.index === undefined || last.index < bodyStart)
    return { body: text, endmatter: "" };

  const raw = text.slice(last.index);
  const before = text.slice(0, last.index);
  let parsed: unknown;
  try {
    parsed = parseYaml(raw.replace(/^\n---[ \t]*\r?\n/, ""));
  } catch {
    return raw.includes("{#") ? { body: before, endmatter: raw } : { body: text, endmatter: "" };
  }
  if (!isPlainObject(parsed) || !("comments" in parsed || "suggestions" in parsed)) {
    return { body: text, endmatter: "" };
  }
  if (!before.includes("{#") && !hasDocumentLevelComment(parsed))
    return { body: text, endmatter: "" };
  return { body: before, endmatter: raw };
}

function frontmatterLength(text: string): number {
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

function parseTree(masked: string): MdNode {
  try {
    return unified().use(remarkParse).use(remarkMdx).parse(masked) as unknown as MdNode;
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

function collectRanges(node: MdNode, guarded: Range[], strings: Range[]): void {
  const own = offsets(node);
  if (own) {
    if (PROTECTED_LEAVES.has(node.type)) {
      guarded.push(own);
      return;
    }
    if (STRING_NODES.has(node.type)) {
      strings.push(own);
      return;
    }
    if (TAIL_STRING_NODES.has(node.type)) {
      const lastChild = node.children?.at(-1);
      const tailStart = (lastChild && offsets(lastChild)?.end) ?? own.start;
      strings.push({ start: tailStart, end: own.end });
    }
    if (JSX_ELEMENTS.has(node.type)) {
      const children = node.children ?? [];
      const first = children[0] && offsets(children[0])?.start;
      const last =
        children.length > 0 ? offsets(children[children.length - 1] as MdNode)?.end : undefined;
      if (first === undefined || last === undefined) {
        guarded.push(own);
        return;
      }
      guarded.push({ start: own.start, end: first }, { start: last, end: own.end });
    }
  }
  for (const child of node.children ?? []) collectRanges(child, guarded, strings);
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

function mask(text: string, ranges: Range[]): string {
  let out = text;
  for (const range of ranges) {
    out = out.slice(0, range.start) + "x".repeat(range.end - range.start) + out.slice(range.end);
  }
  return out;
}

function blank(text: string, ranges: Range[]): string {
  let out = text;
  for (const range of ranges) {
    out =
      out.slice(0, range.start) +
      out.slice(range.start, range.end).replace(/[^\r\n]/g, " ") +
      out.slice(range.end);
  }
  return out;
}

function candidateRanges(visible: string, body: string, from: number): Range[] {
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

  HIGHLIGHT.lastIndex = from;
  for (let match = HIGHLIGHT.exec(visible); match; match = HIGHLIGHT.exec(visible)) {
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

function inside(position: number, ranges: Range[]): boolean {
  return ranges.some((range) => position >= range.start && position < range.end);
}

export function liftReviewLayer(text: string): LiftedReviewLayer {
  const tag = pickTag(text);
  const frontmatter = frontmatterLength(text);
  const { body, endmatter } = splitEndmatter(text, frontmatter);

  const masked = mask(blankOutFrontmatter(body, frontmatter), roughMarks(body, frontmatter));
  const guarded: Range[] = [{ start: 0, end: frontmatter }];
  const strings: Range[] = [];
  collectRanges(parseTree(masked), guarded, strings);

  const candidates = candidateRanges(blank(text, guarded), body, frontmatter);

  const spans: ReviewSpan[] = [];
  let out = "";
  let cursor = 0;
  for (const range of candidates) {
    if (inside(range.start, guarded)) continue;
    const raw = body.slice(range.start, range.end);
    const placeholder = inside(range.start, strings) ? "text" : "component";
    out +=
      body.slice(cursor, range.start) +
      (placeholder === "text"
        ? tag + "_text_" + spans.length + "_end"
        : "<" + tag + ' n="' + spans.length + '" />');
    spans.push({ kind: kindOf(raw), raw, placeholder });
    cursor = range.end;
  }
  out += body.slice(cursor);

  return { source: out, spans, endmatter, tag };
}

export function restoreReviewLayer(source: string, lifted: LiftedReviewLayer): string {
  const seen = new Set<number>();
  let count = 0;
  const pattern = new RegExp(
    "<" + lifted.tag + ' n="(\\d+)" />|' + lifted.tag + "_text_(\\d+)_end",
    "g",
  );
  const body = source.replace(
    pattern,
    (match, component: string | undefined, text: string | undefined) => {
      const index = Number(component ?? text);
      const span = lifted.spans[index];
      count += 1;
      if (!span) throw new Error("review placeholder " + index + " has no recorded span");
      if (span.placeholder !== (component === undefined ? "text" : "component")) {
        throw new Error("review placeholder " + index + " has the wrong form");
      }
      if (seen.has(index))
        throw new Error("review placeholder " + index + " appears more than once");
      seen.add(index);
      return span.raw;
    },
  );
  if (count !== lifted.spans.length) {
    throw new Error("expected " + lifted.spans.length + " review placeholders, found " + count);
  }
  return body + lifted.endmatter;
}
