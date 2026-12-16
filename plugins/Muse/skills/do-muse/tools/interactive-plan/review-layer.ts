import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import { unified } from "unified";
import { parse as parseYaml } from "yaml";

import { extractRoughdraftReviewIndex } from "../../../../../../vendor/rfm/src/index";

export type ReviewSpanKind = "comment" | "highlight" | "addition" | "deletion" | "substitution";

export interface ReviewSpan {
  kind: ReviewSpanKind;
  raw: string;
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
const PROTECTED_LEAVES = new Set([
  "code",
  "inlineCode",
  "html",
  "yaml",
  "mdxFlowExpression",
  "mdxTextExpression",
  "mdxjsEsm",
]);
const FENCED_CODE = /^[ \t]*(?:`{3,}|~{3,})/;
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
  } catch {
    return unified().use(remarkParse).parse(masked) as unknown as MdNode;
  }
}

function collectProtected(node: MdNode, into: Range[]): void {
  const start = node.position?.start.offset;
  const end = node.position?.end.offset;
  if (start === undefined || end === undefined) {
    for (const child of node.children ?? []) collectProtected(child, into);
    return;
  }
  if (PROTECTED_LEAVES.has(node.type)) {
    into.push({ start, end });
    return;
  }
  if (JSX_ELEMENTS.has(node.type)) {
    const children = node.children ?? [];
    const first = children[0]?.position?.start.offset;
    const last = children[children.length - 1]?.position?.end.offset;
    if (first === undefined || last === undefined) {
      into.push({ start, end });
      return;
    }
    into.push({ start, end: first }, { start: last, end });
  }
  for (const child of node.children ?? []) collectProtected(child, into);
}

function collectMarkdownCode(node: MdNode, body: string, into: Range[]): void {
  const start = node.position?.start.offset;
  const end = node.position?.end.offset;
  if (start !== undefined && end !== undefined) {
    if (node.type === "inlineCode") into.push({ start, end });
    if (node.type === "code" && FENCED_CODE.test(body.slice(start, end))) into.push({ start, end });
  }
  for (const child of node.children ?? []) collectMarkdownCode(child, body, into);
}

function blankRanges(text: string, ranges: Range[]): string {
  let out = text;
  for (const range of ranges) {
    out =
      out.slice(0, range.start) +
      out.slice(range.start, range.end).replace(/[^\r\n]/g, " ") +
      out.slice(range.end);
  }
  return out;
}

function indexableText(text: string, body: string, frontmatter: number): string {
  const code: Range[] = [{ start: 0, end: frontmatter }];
  collectMarkdownCode(
    unified().use(remarkParse).parse(blankOutFrontmatter(body, frontmatter)) as unknown as MdNode,
    body,
    code,
  );
  return blankRanges(text, code);
}

function candidateRanges(text: string, body: string, from: number): Range[] {
  const found = extractRoughdraftReviewIndex(text)
    .items.filter(
      (item) =>
        item.endOffset > item.offset && item.offset >= from && item.endOffset <= body.length,
    )
    .map((item) => ({ start: item.offset, end: item.endOffset }))
    .sort((left, right) => left.start - right.start);
  const ranges: Range[] = [];
  for (const range of found) {
    const previous = ranges.at(-1);
    if (previous && range.start < previous.end) continue;
    let start = range.start;
    if (body.slice(start - 3, start) === "==}") {
      const open = body.lastIndexOf("{==", start - 3);
      const floor = previous?.end ?? from;
      if (open >= floor && !body.slice(open + 3, start - 3).includes("==}")) start = open;
    }
    ranges.push({ start, end: range.end });
  }
  return ranges;
}

function kindOf(raw: string): ReviewSpanKind {
  if (raw.startsWith("{==")) return "highlight";
  if (raw.startsWith("{>>")) return "comment";
  if (raw.startsWith("{++")) return "addition";
  if (raw.startsWith("{--")) return "deletion";
  return "substitution";
}

export function liftReviewLayer(text: string): LiftedReviewLayer {
  const tag = pickTag(text);
  const frontmatter = frontmatterLength(text);
  const { body, endmatter } = splitEndmatter(text, frontmatter);
  const candidates = candidateRanges(indexableText(text, body, frontmatter), body, frontmatter);

  let masked = blankOutFrontmatter(body, frontmatter);
  for (const range of candidates) {
    masked =
      masked.slice(0, range.start) + "x".repeat(range.end - range.start) + masked.slice(range.end);
  }
  const protectedRanges: Range[] = [];
  collectProtected(parseTree(masked), protectedRanges);

  const spans: ReviewSpan[] = [];
  let out = "";
  let cursor = 0;
  for (const range of candidates) {
    if (protectedRanges.some((guard) => range.start >= guard.start && range.start < guard.end))
      continue;
    const raw = body.slice(range.start, range.end);
    out += body.slice(cursor, range.start) + "<" + tag + ' n="' + spans.length + '" />';
    spans.push({ kind: kindOf(raw), raw });
    cursor = range.end;
  }
  out += body.slice(cursor);

  return { source: out, spans, endmatter, tag };
}

export function restoreReviewLayer(source: string, lifted: LiftedReviewLayer): string {
  const seen = new Set<number>();
  let count = 0;
  const pattern = new RegExp("<" + lifted.tag + ' n="(\\d+)" />', "g");
  const body = source.replace(pattern, (match, index: string) => {
    const span = lifted.spans[Number(index)];
    count += 1;
    if (!span) throw new Error("review placeholder " + index + " has no recorded span");
    if (seen.has(Number(index)))
      throw new Error("review placeholder " + index + " appears more than once");
    seen.add(Number(index));
    return span.raw;
  });
  if (count !== lifted.spans.length) {
    throw new Error("expected " + lifted.spans.length + " review placeholders, found " + count);
  }
  return body + lifted.endmatter;
}
