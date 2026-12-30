import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";

import type { Place } from "./passage";
import { isPlainObject } from "./review-layer";

/**
 * What a comment is about when that text is built from data and so has no place
 * in the source for a mark: a table cell, a part of a diagram, lines of code, or a line of text.
 */
export interface Target {
  /** `data-block-id` of the diagram or table. A plain HTML table has none and is named by its order. */
  block?: string;
  /** Text of the first cell in the row. Repeats get " (2)", " (3)". */
  row?: string;
  column?: string;
  /** Line number in a code listing: "12", or "old 12" for a removed line. The last one of a range is `lineEnd`. */
  line?: string;
  lineEnd?: string;
  /** The file a listing says it is from. */
  file?: string;
  /** Id of the diagram node. Empty for the whole diagram. */
  node?: string;
  quote: string;
  /** Which one, when several lines have the same text. */
  nth?: number;
}

export interface Spot {
  target: Target;
  /** Offset in the HTML where a badge goes. */
  at: number;
  /** The line of text this is on the page, to match a selection. */
  text?: string;
  nth?: number;
}

export type Placement = { status: "exact" | "moved"; spot: Spot } | { status: "orphaned" };

export interface DiagramNode {
  id: string;
  label: string;
  /** Left, top, width and height as parts of the picture's size. */
  box?: [number, number, number, number];
}

// Keep in step with LEAF and NOT_TEXT in document-client.ts.
const LEAF = new Set(["p", "li", "h1", "h2", "h3", "h4", "h5", "h6", "td", "th", "dt", "dd", "caption", "figcaption", "legend", "label"]);
const NOT_TEXT = new Set(["button", "textarea", "script", "style"]);
const NOT_TEXT_CLASS = /\bmuse-review-(?:badge|thread|summary|actions|spot)\b/;

type Node = DefaultTreeAdapterTypes.ChildNode;
type Element = DefaultTreeAdapterTypes.Element;

const isElement = (node: Node): node is Element => "tagName" in node;
const attr = (node: Element, name: string) => node.attrs.find((item) => item.name === name)?.value;
const isText = (node: Element) => !NOT_TEXT.has(node.tagName) && !NOT_TEXT_CLASS.test(attr(node, "class") ?? "");
const tidy = (text: string) => text.replace(/\s+/g, " ").trim();

function leafText(leaf: Element): string {
  const read = (node: Node): string => {
    if ("value" in node) return node.value;
    return isElement(node) && isText(node) && !LEAF.has(node.tagName) ? node.childNodes.map(read).join("") : "";
  };
  return tidy(leaf.childNodes.map(read).join(""));
}

const hasClass = (node: Element, name: string) => (attr(node, "class") ?? "").split(" ").includes(name);

function textOf(node: Node): string {
  if ("value" in node) return node.value;
  return isElement(node) && isText(node) ? node.childNodes.map(textOf).join("") : "";
}

function descendants(node: Element, name: string): Element[] {
  return node.childNodes.filter(isElement).flatMap((child) => (hasClass(child, name) ? [child] : descendants(child, name)));
}

/** The lines of a listing or a diff, numbered as in the file it shows. */
function readLines(figure: Element, block: string, html: string): Spot[] {
  const file = descendants(figure, "doc-code__file").map(textOf)[0] || undefined;
  let old = 0;
  let current = 0;
  return descendants(figure, "doc-code__line").map((node) => {
    const quote = textOf(node).replace(/\n$/, "");
    const kind = attr(node, "data-kind");
    const hunk = kind === "hunk" ? quote.match(/^@@ -(\d+)(?:,\d+)? \+(\d+)/) : undefined;
    if (hunk) [old, current] = [Number(hunk[1]) - 1, Number(hunk[2]) - 1];
    const line = kind === "hunk" || kind === "meta" ? "" : kind === "del" ? `old ${(old += 1)}` : String(((old += kind === "add" ? 0 : 1), (current += 1)));
    const end = node.sourceCodeLocation?.endTag?.startOffset ?? -1;
    return { target: { block, line, ...(file ? { file } : {}), quote }, at: html[end - 1] === "\n" ? end - 1 : end };
  });
}

/** Gives repeated names a number, so a name always means one thing. */
function counter() {
  const seen = new Map<string, number>();
  return (name: string) => {
    const nth = seen.get(name) ?? 0;
    seen.set(name, nth + 1);
    return nth;
  };
}
const unique = (count: ReturnType<typeof counter>, name: string) => {
  const nth = count(name);
  return nth ? `${name} (${nth + 1})` : name;
};

/** Every place in the rendered document that can hold a comment. */
export function readSpots(html: string): Spot[] {
  const spots: Spot[] = [];
  const lines = counter();
  const tables = counter();
  const endOf = (node: Element) => node.sourceCodeLocation?.endTag?.startOffset ?? -1;
  const add = (node: Element, target: Target | undefined) => {
    const text = leafText(node);
    if (!text) return;
    const nth = lines(text);
    spots.push({ target: target ?? { quote: text, ...(nth ? { nth } : {}) }, at: endOf(node), text, nth });
  };
  const visitTable = (table: Element, block: string) => {
    const rows: Element[] = [];
    const collect = (node: Element) => node.childNodes.filter(isElement).forEach((child) => (child.tagName === "tr" ? rows.push(child) : collect(child)));
    collect(table);
    const cellsOf = (row?: Element) => row?.childNodes.filter(isElement) ?? [];
    const columnCount = counter();
    const columns = cellsOf(rows[0]).map((cell) => unique(columnCount, leafText(cell)));
    const rowCount = counter();
    rows.forEach((row, r) => {
      const cells = cellsOf(row);
      const name = r && cells.length ? unique(rowCount, leafText(cells[0])) : "";
      cells.forEach((cell, c) => {
        add(cell, { block, row: name, column: columns[c] ?? String(c + 1), quote: leafText(cell) });
        cell.childNodes.forEach((child) => visit(child, block));
      });
    });
  };
  const visit = (node: Node, block: string): void => {
    if (!isElement(node) || !isText(node)) return;
    const own = attr(node, "data-block-id") ?? block;
    const nodes = attr(node, "data-muse-nodes");
    if (nodes) for (const { id, label } of JSON.parse(nodes) as DiagramNode[]) spots.push({ target: { block: own, node: id, quote: label }, at: -1 });
    if (hasClass(node, "doc-code")) spots.push(...readLines(node, own, html));
    if (node.tagName === "table") {
      node.childNodes.filter(isElement).filter((child) => child.tagName === "caption").forEach((child) => visit(child, own));
      return visitTable(node, unique(tables, own || "table"));
    }
    if (LEAF.has(node.tagName)) add(node, undefined);
    // The parts of a diagram are in a picture, so their badges go under it.
    if (node.tagName === "figcaption") for (const spot of spots) if (spot.at < 0 && spot.target.block === own) spot.at = endOf(node);
    node.childNodes.forEach((child) => visit(child, own));
  };
  parseFragment(html, { sourceCodeLocationInfo: true }).childNodes.forEach((node) => visit(node, ""));
  return spots.filter((spot) => spot.at >= 0);
}

export interface Picked {
  place?: Place;
  /** A node of a diagram, or the whole diagram when `node` is empty. */
  part?: { block: string; node: string };
  /** First and last line of a listing, counted from zero. */
  lines?: { block: string; from: number; to: number };
}

function joinLines(lines: Spot[]): Spot {
  const last = lines[lines.length - 1];
  return {
    at: last.at,
    target: { ...lines[0].target, ...(lines.length > 1 ? { lineEnd: last.target.line } : {}), quote: lines.map(({ target }) => target.quote).join("\n") },
  };
}

/** Every run of lines as long as the commented one. */
function lineRuns(spots: Spot[], target: Target): Spot[] {
  const size = target.quote.split("\n").length;
  return spots.flatMap((_, i) => {
    const run = spots.slice(i, i + size);
    return run.length === size && run.every((spot) => spot.target.line !== undefined && spot.target.block === run[0].target.block) ? [joinLines(run)] : [];
  });
}

/** The spot a reader picked on the page. */
export function findSpot(spots: Spot[], picked: Picked): Spot | undefined {
  const { place, part, lines } = picked;
  if (lines) {
    const all = spots.filter(({ target }) => target.block === lines.block && target.line !== undefined);
    return lines.from >= 0 && lines.from <= lines.to && lines.to < all.length ? joinLines(all.slice(lines.from, lines.to + 1)) : undefined;
  }
  if (part) return spots.find(({ target }) => target.block === part.block && target.node === part.node);
  return place && spots.find(({ text, nth }) => text === place.block && nth === place.nth);
}

const KEYS = {
  node: ["block", "node", "quote"],
  cell: ["block", "row", "column", "quote"],
  code: ["block", "line", "lineEnd", "quote"],
  line: ["quote", "nth"],
} as const;
const kindOf = (target: Target) => (target.node !== undefined ? "node" : target.row !== undefined ? "cell" : target.line !== undefined ? "code" : "line");

/** What may differ for a comment to still count as found, in the order to try. A diff has a new id after every change. */
const CHANGES: Record<keyof typeof KEYS, readonly (readonly (keyof Target)[])[]> = {
  node: [["quote"], ["node"], ["block"]],
  cell: [["quote"], ["column"], ["row"], ["block"]],
  code: [["block"], ["line", "lineEnd"], ["block", "line", "lineEnd"], ["quote"]],
  line: [["nth"]],
};

/**
 * Where a comment belongs now. It may be found with one thing changed, such as a
 * renamed column, but only when a single place fits. A guess between two would
 * put the comment on the wrong one without a word.
 */
export function resolveTarget(spots: Spot[], target: Target): Placement {
  const kind = kindOf(target);
  const same = kind === "code" ? lineRuns(spots, target) : spots.filter((spot) => kindOf(spot.target) === kind);
  const matching = (keys: readonly (keyof Target)[]) => same.filter((spot) => keys.every((key) => spot.target[key] === target[key]));
  const exact = matching(KEYS[kind]);
  if (exact.length === 1) return { status: "exact", spot: exact[0] };
  for (const changed of CHANGES[kind]) {
    const found = matching(KEYS[kind].filter((key) => !changed.includes(key)));
    if (found.length === 1) return { status: "moved", spot: found[0] };
  }
  return { status: "orphaned" };
}

export function describeTarget({ row, column, node, quote, line, lineEnd, file }: Target): string {
  if (line !== undefined) return `${file ?? "Code"}${line ? `, line ${line}${lineEnd ? ` to ${lineEnd}` : ""}` : ""}`;
  if (node !== undefined) return node ? `Diagram part: ${quote}` : `Diagram: ${quote}`;
  return [row, column === quote ? "" : column, quote].filter((part, i, all) => part && all.indexOf(part) === i).join(", ");
}

export function readTarget(value: unknown): Target | undefined {
  if (!isPlainObject(value) || typeof value.quote !== "string") return undefined;
  const target: Target = { quote: value.quote };
  for (const key of ["block", "row", "column", "node", "line", "lineEnd", "file"] as const) if (typeof value[key] === "string") target[key] = value[key];
  if (Number.isInteger(value.nth)) target.nth = value.nth as number;
  return target;
}
