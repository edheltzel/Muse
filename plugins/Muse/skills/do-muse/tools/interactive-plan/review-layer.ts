export type ReviewSpanKind = "comment" | "highlight" | "addition" | "deletion" | "substitution";

export interface ReviewSpan {
  kind: ReviewSpanKind;
  raw: string;
}

export interface LiftedReviewLayer {
  source: string;
  spans: ReviewSpan[];
  endmatter: string;
}

const PLACEHOLDER_PREFIX = "<MuseReview ";
const PLACEHOLDER_PATTERN = /<MuseReview n="(\d+)" \/>/g;

const MARKERS: Record<string, { kind: ReviewSpanKind; close: string }> = {
  "{==": { kind: "highlight", close: "==}" },
  "{>>": { kind: "comment", close: "<<}" },
  "{++": { kind: "addition", close: "++}" },
  "{--": { kind: "deletion", close: "--}" },
  "{~~": { kind: "substitution", close: "~~}" },
};

const ID_REFERENCE = /^\{#[A-Za-z][A-Za-z0-9_-]*\}/;
const ATTRIBUTE_BLOCK =
  /^\{[A-Za-z][A-Za-z0-9_-]*="(?:[^"\\]|\\.)*"(?:\s+[A-Za-z][A-Za-z0-9_-]*="(?:[^"\\]|\\.)*")*\}/;
const LEGACY_BLOCK = /^\{@[^@]*@\}/;
const FENCE = /^ {0,3}(`{3,}|~{3,})/;
const ENDMATTER_LINE = /^(?:[A-Za-z_][\w-]*:.*|[ \t]+\S.*|[ \t]*-[ \t].*|[ \t]*#.*|)$/;
const ENDMATTER_KEYS = /^(?:comments|suggestions):/m;

function paragraphEnd(text: string, from: number): number {
  const gap = text.indexOf("\n\n", from);
  return gap === -1 ? text.length : gap;
}

function readMark(text: string, start: number): { end: number; kind: ReviewSpanKind } | null {
  const marker = MARKERS[text.slice(start, start + 3)];
  if (!marker) return null;
  const limit = paragraphEnd(text, start);
  const close = text.indexOf(marker.close, start + 3);
  if (close === -1 || close + 3 > limit) return null;
  return { end: close + 3, kind: marker.kind };
}

function readSpan(text: string, start: number): { end: number; kind: ReviewSpanKind } | null {
  const first = readMark(text, start);
  if (!first) return null;
  let end = first.end;
  for (;;) {
    const next = text.startsWith("{>>", end) ? readMark(text, end) : null;
    if (!next) break;
    end = next.end;
  }
  const tail = text.slice(end, end + 400);
  const meta = ID_REFERENCE.exec(tail) ?? ATTRIBUTE_BLOCK.exec(tail) ?? LEGACY_BLOCK.exec(tail);
  if (meta) end += meta[0].length;
  return { end, kind: first.kind };
}

function splitEndmatter(text: string): { body: string; endmatter: string } {
  let searchFrom = text.length;
  while (searchFrom > 0) {
    const at = text.lastIndexOf("\n---\n", searchFrom);
    if (at === -1) break;
    const rest = text.slice(at + 5);
    const lines = rest.split("\n");
    if (ENDMATTER_KEYS.test(rest) && lines.every((line) => ENDMATTER_LINE.test(line))) {
      return { body: text.slice(0, at), endmatter: text.slice(at) };
    }
    searchFrom = at - 1;
  }
  return { body: text, endmatter: "" };
}

export function liftReviewLayer(text: string): LiftedReviewLayer {
  if (text.includes(PLACEHOLDER_PREFIX)) {
    throw new Error("source already contains a MuseReview tag; refusing to lift review marks");
  }
  const { body, endmatter } = splitEndmatter(text);
  const spans: ReviewSpan[] = [];
  let out = "";
  let pos = 0;
  let fence: { char: string; length: number } | null = null;

  while (pos < body.length) {
    const atLineStart = pos === 0 || body[pos - 1] === "\n";
    if (atLineStart) {
      let lineEnd = body.indexOf("\n", pos);
      if (lineEnd === -1) lineEnd = body.length;
      const line = body.slice(pos, lineEnd);
      const opener = FENCE.exec(line);
      if (fence) {
        const closer = new RegExp(
          "^ {0,3}" + (fence.char === "`" ? "`" : "~") + "{" + fence.length + ",}\\s*$",
        );
        if (closer.test(line)) fence = null;
        out += line + (lineEnd < body.length ? "\n" : "");
        pos = Math.min(lineEnd + 1, body.length);
        continue;
      }
      if (opener) {
        fence = { char: opener[1][0], length: opener[1].length };
        out += line + (lineEnd < body.length ? "\n" : "");
        pos = Math.min(lineEnd + 1, body.length);
        continue;
      }
    }
    const ch = body[pos];
    if (ch === "`") {
      let run = 1;
      while (body[pos + run] === "`") run++;
      const ticks = "`".repeat(run);
      const limit = paragraphEnd(body, pos);
      let search = pos + run;
      let closeAt = -1;
      while (search < limit) {
        const found = body.indexOf(ticks, search);
        if (found === -1 || found >= limit) break;
        let after = found + run;
        while (body[after] === "`") after++;
        if (after - found === run) {
          closeAt = found;
          break;
        }
        search = after;
      }
      const stop = closeAt === -1 ? pos + run : closeAt + run;
      out += body.slice(pos, stop);
      pos = stop;
      continue;
    }
    if (ch === "{") {
      const span = readSpan(body, pos);
      if (span) {
        out += PLACEHOLDER_PREFIX + 'n="' + spans.length + '" />';
        spans.push({ kind: span.kind, raw: body.slice(pos, span.end) });
        pos = span.end;
        continue;
      }
    }
    out += ch;
    pos++;
  }

  return { source: out, spans, endmatter };
}

export function restoreReviewLayer(
  source: string,
  lifted: Pick<LiftedReviewLayer, "spans" | "endmatter">,
): string {
  const body = source.replace(
    PLACEHOLDER_PATTERN,
    (match, index: string) => lifted.spans[Number(index)]?.raw ?? match,
  );
  return body + lifted.endmatter;
}
