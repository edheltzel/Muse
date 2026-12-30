import { parseFrontmatter } from "./mdx-loader";
import type { ReviewSourceFormat } from "./review-layer";
import { prepareReview, reviewTitle } from "./review-render";

export interface Change {
  kind: "same" | "added" | "removed";
  text: string;
}

export interface SectionChange {
  title: string;
  status: "same" | "changed" | "added" | "removed";
  /** The section stands at another place among those that were kept. */
  moved: boolean;
  changes: Change[];
}

interface Section {
  key: string;
  title: string;
  text: string;
}

/** Above this many word pairs a section is shown as replaced, so a huge one cannot stall the server. */
const MAX_PAIRS = 4_000_000;

/** The document's own text in parts that start at each `##`. Comments are not part of it. */
function readSections(source: string, format: ReviewSourceFormat): Section[] {
  const { source: anchored, view } = prepareReview(source, format);
  const { body: rest } = parseFrontmatter(anchored);
  const body = reviewTitle(rest, view);
  // Muse writes the status itself, so it is not a change to the text.
  const details = reviewTitle(anchored.slice(0, anchored.length - rest.length), view).split("\n").filter((line) => !/^(?:---|status:.*)?\s*$/.test(line)).join("\n");
  const parts: { title: string; lines: string[] }[] = [{ title: "Beginning", lines: [] }];
  let fence = "";
  for (const line of body.split("\n")) {
    const mark = line.match(/^\s*(`{3,}|~{3,})/)?.[1];
    if (mark && !fence) fence = mark;
    else if (mark && mark[0] === fence[0] && mark.length >= fence.length && line.trim() === mark) fence = "";
    const heading = fence ? undefined : line.match(/^##\s+(.+?)\s*#*\s*$/)?.[1];
    if (heading) parts.push({ title: heading, lines: [] });
    parts[parts.length - 1].lines.push(line);
  }
  const seen = new Map<string, number>();
  const sections = parts.map(({ title, lines }) => {
    const nth = seen.get(title) ?? 0;
    seen.set(title, nth + 1);
    return { key: `${nth}:${title}`, title, text: lines.join("\n").trim() };
  });
  return [{ key: "details", title: "Page details", text: details }, ...sections].filter(({ text }) => text);
}

/** Row lengths of the longest common run, for two short lists. */
function common(a: string[], b: string[]): Uint32Array[] {
  const rows = Array.from({ length: a.length + 1 }, () => new Uint32Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) rows[i][j] = a[i] === b[j] ? rows[i + 1][j + 1] + 1 : Math.max(rows[i + 1][j], rows[i][j + 1]);
  }
  return rows;
}

export function diffWords(before: string, after: string): Change[] {
  const a = before.match(/\s+|[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]/gu) ?? [];
  const b = after.match(/\s+|[\p{L}\p{N}_]+|[^\s\p{L}\p{N}_]/gu) ?? [];
  const changes: Change[] = [];
  const add = (kind: Change["kind"], text: string) => {
    if (!text) return;
    const last = changes[changes.length - 1];
    if (last?.kind === kind) last.text += text;
    else changes.push({ kind, text });
  };
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start += 1;
  let end = 0;
  while (end < a.length - start && end < b.length - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end += 1;
  add("same", a.slice(0, start).join(""));
  const left = a.slice(start, a.length - end);
  const right = b.slice(start, b.length - end);
  if (left.length * right.length > MAX_PAIRS) {
    add("removed", left.join(""));
    add("added", right.join(""));
  } else {
    const rows = common(left, right);
    let i = 0;
    let j = 0;
    while (i < left.length || j < right.length) {
      if (i < left.length && j < right.length && left[i] === right[j]) {
        add("same", left[i]);
        i += 1;
        j += 1;
      } else if (j >= right.length || (i < left.length && rows[i + 1][j] >= rows[i][j + 1])) {
        add("removed", left[i]);
        i += 1;
      } else {
        add("added", right[j]);
        j += 1;
      }
    }
  }
  add("same", a.slice(a.length - end).join(""));
  return changes;
}

export function diffVersions(before: string, after: string, format: ReviewSourceFormat): SectionChange[] {
  const both = [readSections(before, format), readSections(after, format)];
  // The details at the top are worth a line only when they changed.
  const [was, is] = both.map((sections) => sections.find(({ key }) => key === "details")?.text);
  const [old, now] = was === is ? both.map((sections) => sections.filter(({ key }) => key !== "details")) : both;
  const oldKeys = new Map(old.map((section) => [section.key, section]));
  const newKeys = new Set(now.map(({ key }) => key));
  // Kept sections that are still in the old order did not move. The fewest possible count as moved.
  const kept = [old.filter(({ key }) => newKeys.has(key)).map(({ key }) => key), now.filter(({ key }) => oldKeys.has(key)).map(({ key }) => key)];
  const rows = common(kept[0], kept[1]);
  const still = new Set<string>();
  for (let i = 0, j = 0; i < kept[0].length && j < kept[1].length; ) {
    if (kept[0][i] === kept[1][j]) {
      still.add(kept[0][i]);
      i += 1;
      j += 1;
    } else if (rows[i + 1][j] >= rows[i][j + 1]) i += 1;
    else j += 1;
  }
  const result: SectionChange[] = now.map(({ key, title, text }) => {
    const was = oldKeys.get(key);
    if (!was) return { title, status: "added", moved: false, changes: [{ kind: "added", text }] };
    return was.text === text
      ? { title, status: "same", moved: !still.has(key), changes: [] }
      : { title, status: "changed", moved: !still.has(key), changes: diffWords(was.text, text) };
  });
  // A removed section is listed where it was: after the one that stood before it.
  old.forEach(({ key, title, text }, i) => {
    if (newKeys.has(key)) return;
    const before = old.slice(0, i).reverse().find((section) => newKeys.has(section.key));
    const at = before ? now.findIndex((section) => section.key === before.key) + 1 : 0;
    const removedBefore = old.slice(0, i).filter((section) => !newKeys.has(section.key) && old.indexOf(section) > (before ? old.indexOf(before) : -1)).length;
    const position = result.indexOf(result.filter((entry) => entry.status !== "removed")[at - 1]) + 1 + removedBefore;
    result.splice(position, 0, { title, status: "removed", moved: false, changes: [{ kind: "removed", text }] });
  });
  return result;
}
