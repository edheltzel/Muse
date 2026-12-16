import { describe, expect, test } from "bun:test";
import { compile } from "@mdx-js/mdx";
import {
  liftReviewLayer,
  restoreReviewLayer,
} from "../plugins/Muse/skills/do-muse/tools/interactive-plan/review-layer";
import { extractRoughdraftReviewIndex } from "../vendor/rfm/src/index";
import { MARK, contexts } from "./fixtures/review/contexts";
import { structure, syntaxMap } from "./fixtures/review/structure";

async function compiled(source: string): Promise<string | null> {
  try {
    return String(await compile(source));
  } catch {
    return null;
  }
}

function components(output: string, tag: string): number {
  return output.match(new RegExp("_jsxs?\\(" + tag + ",", "g"))?.length ?? 0;
}

function classOf(character: string): string {
  if (/[A-Za-z0-9]/.test(character)) return "word";
  if (/\s/.test(character)) return "space";
  return "punct:" + character;
}

const ANY_MARK =
  /\{(?:>>[\s\S]*?<<|\+\+[\s\S]*?\+\+|--[\s\S]*?--|~~[\s\S]*?~~|==[\s\S]*?==)\}(?:\{#[A-Za-z0-9_-]+\}|\{[A-Za-z][A-Za-z0-9_-]*="[^{}]*\})?/g;

function markRanges(text: string): Array<[number, number]> {
  return [...text.matchAll(ANY_MARK)].map((match) => [match.index, match.index + match[0].length]);
}

function boundaries(text: string): number[] {
  const forbidden = markRanges(text);
  const result: number[] = [];
  for (let index = 0; index <= text.length; index += 1) {
    if (forbidden.some(([from, to]) => index > from && index < to)) continue;
    if (text[index - 1] === "\r" && text[index] === "\n") continue;
    if (
      index === 0 ||
      index === text.length ||
      classOf(text[index - 1] as string) !== classOf(text[index] as string)
    ) {
      result.push(index);
    }
  }
  return result;
}

function withoutMarks(text: string): { text: string; shift: (position: number) => number } {
  const ranges = markRanges(text);
  let out = "";
  let cursor = 0;
  for (const [from, to] of ranges) {
    out += text.slice(cursor, from);
    cursor = to;
  }
  out += text.slice(cursor);
  return {
    text: out,
    shift: (position) =>
      position -
      ranges.filter(([, to]) => to <= position).reduce((sum, [from, to]) => sum + to - from, 0),
  };
}

const MARKER_PREFIX = /^[ \t>]*(?:>|[-*+]|\d+[.)]?)$/;
const BEFORE_OPENER = /^[ \t]*(?:>|[-*+] |\d+[.)] )/;

function exempt(
  text: string,
  at: number,
  position: number,
  syntax: ReturnType<typeof syntaxMap>,
): boolean {
  if (syntax.inside.some(([from, to]) => position > from && position < to)) return true;
  if (syntax.closed.some(([from, to]) => position >= from && position <= to)) return true;
  if (syntax.openers.has(position)) return true;
  const lineStart = text.lastIndexOf("\n", at - 1) + 1;
  const lineEnd = text.indexOf("\n", at);
  const before = text.slice(lineStart, at);
  const after = text.slice(at, lineEnd === -1 ? text.length : lineEnd);
  if (MARKER_PREFIX.test(before)) return true;
  if (BEFORE_OPENER.test(after) && before.trim() === "") return true;
  if (/^[ \t]*>/.test(after) && /^[ \t>]*$/.test(before)) return true;
  return false;
}

describe("a mark at every token boundary behaves like the document without it", () => {
  for (const context of contexts) {
    if (context.rfmMissesLive) continue;
    for (const [eolName, convert] of [
      ["LF", (text: string) => text],
      ["CRLF", (text: string) => text.replaceAll("\n", "\r\n")],
    ] as const) {
      test(context.name + " (" + eolName + ")", async () => {
        const base = convert(context.text);
        const baseLift = liftReviewLayer(base);
        const baseOutput = await compiled(baseLift.source);
        const baseComponents = baseOutput === null ? 0 : components(baseOutput, baseLift.tag);
        const baseStructure = structure(baseLift.source, baseLift.tag);
        const plain = withoutMarks(base);
        const syntax = syntaxMap(plain.text);
        const failures: string[] = [];

        for (const at of boundaries(base)) {
          const text = base.slice(0, at) + MARK + base.slice(at);
          const label = JSON.stringify(text.slice(Math.max(0, at - 12), at + MARK.length + 8));
          const position = plain.shift(at);
          const insideSyntax = exempt(base, at, position, syntax);
          const glued = false;

          let lifted;
          try {
            lifted = liftReviewLayer(text);
          } catch (error) {
            if (!insideSyntax && !glued)
              failures.push(label + " refused outside MDX syntax: " + String(error).slice(0, 80));
            continue;
          }
          try {
            if (restoreReviewLayer(lifted.source, lifted) !== text)
              failures.push(label + " restore differs");
          } catch (error) {
            failures.push(label + " restore threw: " + String(error).slice(0, 80));
          }
          if (insideSyntax || glued) continue;
          const indexed = extractRoughdraftReviewIndex(text).items.some((item) => item.id === "c1");
          const extra = lifted.spans.length - baseLift.spans.length;
          if (!indexed) continue;
          if (base.slice(Math.max(0, at - 3), at) === "==}") continue;
          if (extra !== 1)
            failures.push(label + " RFM indexes the mark but span delta is " + extra);
          const output = await compiled(lifted.source);
          if ((output === null) !== (baseOutput === null)) {
            failures.push(label + " compile outcome " + (output === null ? "fails" : "passes"));
            continue;
          }
          if (output !== null && components(output, lifted.tag) !== baseComponents + extra) {
            failures.push(
              label +
                " components " +
                components(output, lifted.tag) +
                " expected " +
                (baseComponents + extra),
            );
          }
          if (
            JSON.stringify(structure(lifted.source, lifted.tag)) !== JSON.stringify(baseStructure)
          ) {
            failures.push(label + " structure differs");
          }
        }
        expect(failures).toEqual([]);
      });
    }
  }
});
