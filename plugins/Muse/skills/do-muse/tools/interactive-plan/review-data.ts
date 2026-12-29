import { stringify } from "yaml";

import type { Decision, ReviewData } from "../../../../components/review-context";
import { readTarget, type Target } from "./anchoring";
import { isPlainObject, MUSE_KEYS, splitReviewEndmatter } from "./review-layer";

export const INTENTS = ["issue", "suggestion", "question", "nitpick", "todo", "praise"] as const;
export type Intent = (typeof INTENTS)[number];

/** Comment data RFM has no field for. Missing values mean the default. */
export interface CommentMeta {
  intent?: Intent;
  blocks?: boolean;
  target?: Target;
  resolution?: Resolution;
}

export interface Resolution {
  by: string;
  at: string;
  note?: string;
}

export function isIntent(value: unknown): value is Intent {
  return (INTENTS as readonly unknown[]).includes(value);
}

function readValues<T>(value: unknown, read: (entry: unknown) => T | undefined): Record<string, T> {
  if (!isPlainObject(value)) return {};
  return Object.fromEntries(
    Object.entries(value).flatMap(([key, entry]) => {
      const result = read(entry);
      return result === undefined ? [] : [[key, result]];
    }),
  );
}

function withEndmatter(body: string, data: Record<string, unknown>): string {
  return Object.keys(data).length ? `${body.trimEnd()}\n\n---\n${stringify(data)}` : body;
}

export function readReviewData(text: string): ReviewData {
  const { parsed } = splitReviewEndmatter(text);
  return {
    answers: readValues(parsed?.answers, (entry) => (typeof entry === "string" ? entry : typeof entry === "number" ? String(entry) : undefined)),
    checklist: readValues(parsed?.checklist, (entry) => (typeof entry === "boolean" ? entry : undefined)),
    decisions: readValues(parsed?.decisions, (entry): Decision | undefined =>
      isPlainObject(entry) && typeof entry.by === "string" && typeof entry.at === "string"
        ? { by: entry.by, at: entry.at, ...(typeof entry.why === "string" ? { why: entry.why } : {}), ...(typeof entry.asked === "string" ? { asked: entry.asked } : {}) }
        : undefined),
  };
}

export function readCommentMeta(text: string): Record<string, CommentMeta> {
  return readValues(splitReviewEndmatter(text).parsed?.muse, (entry) => {
    if (!isPlainObject(entry)) return undefined;
    const target = readTarget(entry.target);
    return {
      ...(isIntent(entry.intent) ? { intent: entry.intent } : {}),
      ...(typeof entry.blocks === "boolean" ? { blocks: entry.blocks } : {}),
      ...(target ? { target } : {}),
      ...(isPlainObject(entry.resolution) && typeof entry.resolution.by === "string" && typeof entry.resolution.at === "string"
        ? { resolution: { by: entry.resolution.by, at: entry.resolution.at, ...(typeof entry.resolution.note === "string" ? { note: entry.resolution.note } : {}) } }
        : {}),
    };
  });
}

/**
 * Run an RFM edit on a file that also holds Muse data. RFM only sees endmatter
 * that has comments in it, so with Muse keys left in place it would add a
 * second block below the first.
 */
export function editWithoutMuseData(text: string, edit: (text: string) => string): string {
  const { body, parsed } = splitReviewEndmatter(text);
  const entries = Object.entries(parsed ?? {});
  const muse = entries.filter(([key]) => MUSE_KEYS.has(key));
  if (!muse.length) return edit(text);
  const bare = withEndmatter(body, Object.fromEntries(entries.filter(([key]) => !MUSE_KEYS.has(key))));
  const edited = edit(bare);
  if (edited === bare) return text;
  const next = splitReviewEndmatter(edited);
  return withEndmatter(next.body, { ...next.parsed, ...Object.fromEntries(muse) });
}

/** Set one saved value, or remove it with `undefined`. */
export function setReviewValue(text: string, key: "answers" | "checklist" | "decisions" | "muse", id: string, value: string | boolean | CommentMeta | Decision | undefined): string {
  const { body, parsed } = splitReviewEndmatter(text);
  const { [key]: current, ...rest } = parsed ?? {};
  const values = { ...(isPlainObject(current) ? current : {}) };
  if (value === undefined) delete values[id];
  else values[id] = value;
  return withEndmatter(body, Object.keys(values).length ? { ...rest, [key]: values } : rest);
}
