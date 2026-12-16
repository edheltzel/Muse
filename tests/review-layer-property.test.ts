import { afterAll, describe, expect, test } from "bun:test";
import { compile } from "@mdx-js/mdx";
import {
  liftReviewLayer,
  restoreReviewLayer,
} from "../plugins/Muse/skills/do-muse/tools/interactive-plan/review-layer";
import { MARK, contexts } from "./fixtures/review/contexts";
import { structure } from "./fixtures/review/structure";

const LOUD = /can't be placed safely|not valid MDX|did not settle|ambiguous/;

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

const refusals = new Map<string, { total: number; refused: number }>();

afterAll(() => {
  const rows = [...refusals.entries()]
    .filter(([, count]) => count.refused > 0)
    .map(([name, count]) => name + ": " + count.refused + "/" + count.total);
  const refused = [...refusals.values()].reduce((sum, count) => sum + count.refused, 0);
  const total = [...refusals.values()].reduce((sum, count) => sum + count.total, 0);
  console.log(
    "property: " + refused + " of " + total + " positions refused loudly\n" + rows.join("\n"),
  );
});

describe("a mark at every token boundary is a correct lift or a loud refusal", () => {
  for (const context of contexts) {
    if (context.rfmMissesLive) continue;
    for (const [eolName, convert] of [
      ["LF", (text: string) => text],
      ["CRLF", (text: string) => text.replaceAll("\n", "\r\n")],
    ] as const) {
      test(context.name + " (" + eolName + ")", async () => {
        const base = convert(context.text);
        const failures: string[] = [];
        const count = refusals.get(context.name) ?? { total: 0, refused: 0 };
        refusals.set(context.name, count);

        for (const at of boundaries(base)) {
          const text = base.slice(0, at) + MARK + base.slice(at);
          const label = JSON.stringify(text.slice(Math.max(0, at - 12), at + MARK.length + 8));
          count.total += 1;
          let lifted;
          try {
            lifted = liftReviewLayer(text);
          } catch (error) {
            if (LOUD.test(String(error))) count.refused += 1;
            else failures.push(label + " threw something else: " + String(error).slice(0, 100));
            continue;
          }
          if (restoreReviewLayer(lifted.source, lifted) !== text)
            failures.push(label + " restore differs");
          const plain = text.replace(ANY_MARK, "");
          const output = await compiled(lifted.source.replace(ANY_MARK, ""));
          const plainOutput = await compiled(plain);
          if ((output === null) !== (plainOutput === null)) {
            failures.push(label + " compile outcome differs from the mark-free document");
            continue;
          }
          if (output !== null && components(output, lifted.tag) !== lifted.spans.length) {
            failures.push(
              label +
                " components " +
                components(output, lifted.tag) +
                " for " +
                lifted.spans.length +
                " spans",
            );
          }
          const expected = structure(plain, lifted.tag);
          const actual = structure(lifted.source.replace(ANY_MARK, ""), lifted.tag);
          if (JSON.stringify(actual) !== JSON.stringify(expected))
            failures.push(label + " structure differs");
        }
        expect(failures).toEqual([]);
      });
    }
  }
});
