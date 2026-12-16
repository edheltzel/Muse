import { parse as parseYaml } from "yaml";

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

interface Mark {
  end: number;
  kind: ReviewSpanKind;
}

interface Fence {
  marker: string;
  length: number;
  depth: number;
  info: string;
}

const PLACEHOLDER_BASE = "MuseReview";
const ID_REFERENCE = /\{#[A-Za-z][A-Za-z0-9_-]*\}/y;
const ATTRIBUTE_NAME = /^[A-Za-z][A-Za-z0-9_-]*$/;
const ENDMATTER_DELIMITER = /\n---[ \t]*\r?\n/g;
const FRONTMATTER = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;
const FENCE_LINE = /^((?:[ \t]{0,3}>[ \t]?)*)[ \t]{0,3}(`{3,}|~{3,})(.*)$/;
const ESM_LINE = /^(?:import|export)\s/;
const BLANK_LINE_BREAK = /\r?\n[ \t]*\r?\n/;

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

function nextLine(text: string, offset: number): number {
  const newline = text.indexOf("\n", offset);
  return newline === -1 ? text.length : newline + 1;
}

function fenceOf(line: string): Fence | null {
  const match = FENCE_LINE.exec(line);
  if (!match) return null;
  const run = match[2] ?? "";
  return {
    marker: run[0] ?? "",
    length: run.length,
    depth: (match[1] ?? "").split(">").length - 1,
    info: (match[3] ?? "").trim(),
  };
}

function frontmatterLength(text: string): number {
  const match = FRONTMATTER.exec(text);
  if (!match) return 0;
  const content = match[1] ?? "";
  if (content.trim() === "") return match[0].length;
  try {
    return isPlainObject(parseYaml(content)) ? match[0].length : 0;
  } catch {
    return 0;
  }
}

function inlineCodeEnd(text: string, offset: number): number | null {
  if (text[offset] !== "`") return null;
  let length = 1;
  while (text[offset + length] === "`") length += 1;
  const closing = text.indexOf("`".repeat(length), offset + length);
  return closing === -1 ? null : closing + length;
}

function canonicalMetadataEnd(text: string, offset: number): number | null {
  let cursor = offset + 1;
  let sawAttribute = false;
  while (cursor < text.length) {
    while (text[cursor] === " " || text[cursor] === "\t") cursor += 1;
    if (text[cursor] === "}") return sawAttribute ? cursor + 1 : null;

    const nameStart = cursor;
    while (cursor < text.length && /[A-Za-z0-9_-]/.test(text[cursor] ?? "")) cursor += 1;
    if (!ATTRIBUTE_NAME.test(text.slice(nameStart, cursor)) || text[cursor] !== "=") return null;
    cursor += 1;
    if (text[cursor] !== '"') return null;
    cursor += 1;

    let closed = false;
    while (cursor < text.length) {
      const character = text[cursor];
      if (character === "\\") {
        if (text[cursor + 1] === undefined) return null;
        cursor += 2;
        continue;
      }
      if (character === '"') {
        cursor += 1;
        closed = true;
        break;
      }
      if (character === "\n" || character === "\r") return null;
      cursor += 1;
    }
    if (!closed) return null;
    sawAttribute = true;
  }
  return null;
}

function metadataEnd(text: string, offset: number, allowLegacy: boolean): number | null {
  if (allowLegacy && text.startsWith("{@", offset)) {
    const close = text.indexOf("@}", offset + 2);
    return close === -1 ? null : close + 2;
  }
  if (text[offset] !== "{") return null;
  ID_REFERENCE.lastIndex = offset;
  const reference = ID_REFERENCE.exec(text);
  if (reference) return offset + reference[0].length;
  return canonicalMetadataEnd(text, offset);
}

function commentEnd(text: string, offset: number): number | null {
  const close = text.indexOf("<<}", offset + 3);
  if (close === -1) return null;
  return metadataEnd(text, close + 3, true) ?? close + 3;
}

function wrappedEnd(text: string, offset: number, close: string): number | null {
  const at = text.indexOf(close, offset + 3);
  return at === -1 ? null : at + close.length;
}

function suggestionMark(text: string, offset: number): Mark | null {
  const single: Array<[string, string, ReviewSpanKind]> = [
    ["{++", "++}", "addition"],
    ["{--", "--}", "deletion"],
  ];
  for (const [open, close, kind] of single) {
    if (!text.startsWith(open, offset)) continue;
    const end = wrappedEnd(text, offset, close);
    if (end === null) return null;
    return { end: metadataEnd(text, end, false) ?? end, kind };
  }
  if (text.startsWith("{~~", offset)) {
    const separator = text.indexOf("~>", offset + 3);
    const close = separator === -1 ? -1 : text.indexOf("~~}", separator + 2);
    if (close === -1) return null;
    return { end: metadataEnd(text, close + 3, false) ?? close + 3, kind: "substitution" };
  }
  return null;
}

function markAt(text: string, offset: number): Mark | null {
  if (text.startsWith("{==", offset)) {
    const close = text.indexOf("==}", offset + 3);
    if (close === -1) return null;
    let end = close + 3;
    while (text.startsWith("{>>", end)) {
      const next = commentEnd(text, end);
      if (next === null) break;
      end = next;
    }
    return { end, kind: "highlight" };
  }
  if (text.startsWith("{>>", offset)) {
    const end = commentEnd(text, offset);
    return end === null ? null : { end, kind: "comment" };
  }
  return suggestionMark(text, offset);
}

function skipQuoted(text: string, offset: number): number {
  const quote = text[offset];
  let cursor = offset + 1;
  while (cursor < text.length) {
    if (text[cursor] === "\\") {
      cursor += 2;
      continue;
    }
    if (text[cursor] === quote) return cursor + 1;
    cursor += 1;
  }
  return -1;
}

function skipExpression(text: string, offset: number): number {
  let depth = 0;
  let cursor = offset;
  while (cursor < text.length) {
    const character = text[cursor];
    if (character === '"' || character === "'" || character === "`") {
      const end = skipQuoted(text, cursor);
      if (end === -1) return -1;
      cursor = end;
      continue;
    }
    if (character === "{") depth += 1;
    if (character === "}") {
      depth -= 1;
      if (depth === 0) return cursor + 1;
    }
    cursor += 1;
  }
  return -1;
}

function skipTag(text: string, offset: number): number {
  if (!/[A-Za-z/>]/.test(text[offset + 1] ?? "")) return -1;
  let cursor = offset + 1;
  while (cursor < text.length) {
    const character = text[cursor];
    if (character === '"' || character === "'") {
      const close = text.indexOf(character, cursor + 1);
      if (close === -1) return -1;
      cursor = close + 1;
      continue;
    }
    if (character === "{") {
      const end = skipExpression(text, cursor);
      if (end === -1) return -1;
      cursor = end;
      continue;
    }
    if (character === ">") return cursor + 1;
    cursor += 1;
  }
  return -1;
}

function pickTag(text: string): string {
  let index = 1;
  while (text.includes(PLACEHOLDER_BASE + index)) index += 1;
  return PLACEHOLDER_BASE + index;
}

export function liftReviewLayer(text: string): LiftedReviewLayer {
  const tag = pickTag(text);
  const frontmatter = text.slice(0, frontmatterLength(text));
  const { body, endmatter } = splitEndmatter(text, frontmatter.length);
  const spans: ReviewSpan[] = [];
  let out = frontmatter;
  let pos = frontmatter.length;
  let fence: Fence | null = null;

  while (pos < body.length) {
    if (pos === 0 || body[pos - 1] === "\n") {
      const lineEnd = nextLine(body, pos);
      const line = body.slice(pos, lineEnd).replace(/\r?\n$/, "");
      if (fence && fence.depth > 0 && !/^[ \t]{0,3}>/.test(line)) fence = null;
      const found = fenceOf(line);
      if (found && !fence && !(found.marker === "`" && found.info.includes("`"))) {
        fence = found;
        out += body.slice(pos, lineEnd);
        pos = lineEnd;
        continue;
      }
      if (
        found &&
        fence &&
        found.depth === fence.depth &&
        found.marker === fence.marker &&
        found.length >= fence.length &&
        found.info === ""
      ) {
        fence = null;
        out += body.slice(pos, lineEnd);
        pos = lineEnd;
        continue;
      }
      if (fence) {
        out += body.slice(pos, lineEnd);
        pos = lineEnd;
        continue;
      }
      if (ESM_LINE.test(line)) {
        const gap = BLANK_LINE_BREAK.exec(body.slice(pos));
        const stop = gap ? pos + gap.index : body.length;
        out += body.slice(pos, stop);
        pos = stop;
        continue;
      }
    }

    if (
      body[pos] === "\\" &&
      pos + 1 < body.length &&
      body[pos + 1] !== "\n" &&
      body[pos + 1] !== "\r"
    ) {
      out += body.slice(pos, pos + 2);
      pos += 2;
      continue;
    }

    const codeEnd = inlineCodeEnd(body, pos);
    if (codeEnd !== null) {
      out += body.slice(pos, codeEnd);
      pos = codeEnd;
      continue;
    }

    const character = body[pos];
    if (character === "{") {
      const mark = markAt(body, pos);
      if (mark) {
        out += "<" + tag + ' n="' + spans.length + '" />';
        spans.push({ kind: mark.kind, raw: body.slice(pos, mark.end) });
        pos = mark.end;
        continue;
      }
      const end = skipExpression(body, pos);
      if (end !== -1) {
        out += body.slice(pos, end);
        pos = end;
        continue;
      }
    }
    if (character === "<") {
      const end = skipTag(body, pos);
      if (end !== -1) {
        out += body.slice(pos, end);
        pos = end;
        continue;
      }
    }
    out += character;
    pos += 1;
  }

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
