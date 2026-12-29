import { collectHtmlIds } from "./schema";
import { extractRoughdraftReviewIndex, type RfmReviewItem } from "../../../../vendor/rfm/src/index";
import { describeTarget, readSpots, resolveTarget, type Placement } from "./anchoring";
import { dayAndTime } from "./decision-log";
import type { Intent, Resolution } from "./review-data";
import type { ReviewItem } from "./review-readiness";
import { escapeHtml } from "./shared";
import { liftReviewLayer, type LiftedReviewLayer, type ReviewSpan } from "./review-layer";

export const reviewStyles = `
.muse-review-thread { box-sizing: border-box; width: min(25rem, 90vw); margin: auto; padding: 1rem; background: var(--panel); color: var(--ink); border: 1px solid var(--edge); border-radius: 8px; }
.muse-review-badge { cursor: pointer; margin-inline: .25em; padding: .2em .55em; background: var(--soft); color: var(--ink); border: 1px solid var(--edge); border-radius: 1em; }
.muse-review-note, .muse-review-warning { display: block; margin-block: .5rem; overflow-wrap: anywhere; white-space: pre-wrap; }
.muse-review-meta { display: flex; flex-wrap: wrap; gap: .5rem; font-size: .9em; }
.muse-decisions ol { padding: 0; list-style: none; }
.muse-decisions li { padding-block: 12px; border-top: 1px solid var(--line); }
.muse-decisions li p { margin: 2px 0; overflow-wrap: anywhere; }
.muse-review-summary-list { list-style: none; padding: 0; }
.muse-review-summary-list > li { display: flex; gap: 1rem; border-top: 1px solid var(--line); padding-block: 1rem; }
.muse-review-summary-list > li > div { min-width: 0; overflow-wrap: anywhere; }
.muse-review-spot { margin-inline-start: .5em; white-space: nowrap; }
.muse-review-spot .muse-review-thread { white-space: normal; font-family: var(--font-sans); font-size: 15px; }
.muse-review-meaning { margin: .25rem 0; color: var(--muted); font-size: .9em; }
.muse-review-mark { padding-block: .1em; background: var(--soft); color: inherit; border-bottom: 2px solid var(--ink); }
.muse-review-ins { color: var(--ok); }
.muse-review-del { color: var(--stop); }
`;

const REVIEW_MARK_DELIMITERS: ReadonlyArray<readonly [string, string]> = [
  ["{==", "==}"],
  ["{>>", "<<}"],
  ["{++", "++}"],
  ["{--", "--}"],
  ["{~~", "~~}"],
];

export function hasReviewMarkSyntax(text: string): boolean {
  return REVIEW_MARK_DELIMITERS.some(([open, close]) => {
    const at = text.indexOf(open);
    return at !== -1 && text.indexOf(close, at + open.length) !== -1;
  });
}

export interface ReviewThread {
  number: number;
  root: RfmReviewItem;
  replies: RfmReviewItem[];
  warnings: string[];
}

export interface ReviewMark {
  span: ReviewSpan;
  items: RfmReviewItem[];
}

export interface ReviewLayerView {
  token: string;
  marks: ReviewMark[];
  threads: ReviewThread[];
  threadOf: Map<RfmReviewItem, ReviewThread>;
  warnings: string[];
  /** Set by the document page, which shows what each thread means for approval. */
  items?: ReviewItem[];
  /** Where comments on built text belong now, by thread number. */
  placements?: Map<number, Placement>;
}

const RAW_TEXT_ELEMENTS = ["pre", "code", "script", "style", "textarea", "title"];

export function buildReviewThreads(items: RfmReviewItem[]): { threads: ReviewThread[]; threadOf: Map<RfmReviewItem, ReviewThread> } {
  const first = new Map<string, RfmReviewItem>();
  const duplicates = new Set<string>();
  for (const item of items) {
    if (first.has(item.id)) duplicates.add(item.id);
    else first.set(item.id, item);
  }
  const position = new Map(items.map((item, index) => [item, index]));
  const resolved = new Map<RfmReviewItem, RfmReviewItem>();
  const rootOf = (item: RfmReviewItem): RfmReviewItem => {
    const chain: RfmReviewItem[] = [];
    const chainIndex = new Map<RfmReviewItem, number>();
    let current = item;
    let root: RfmReviewItem;
    for (;;) {
      const known = resolved.get(current);
      if (known) {
        root = known;
        break;
      }
      chainIndex.set(current, chain.length);
      chain.push(current);
      const parent = current.parentId ? first.get(current.parentId) : undefined;
      if (!parent) {
        root = current;
        break;
      }
      const loop = chainIndex.get(parent);
      if (loop !== undefined) {
        root = chain.slice(loop).reduce((earliest, member) => ((position.get(member) ?? 0) < (position.get(earliest) ?? 0) ? member : earliest));
        break;
      }
      current = parent;
    }
    for (const member of chain) resolved.set(member, root);
    return root;
  };
  const roots = new Map(items.map((item) => [item, rootOf(item)]));
  const threads: ReviewThread[] = [];
  const threadOf = new Map<RfmReviewItem, ReviewThread>();
  for (const item of items) {
    if (roots.get(item) !== item) continue;
    const warnings: string[] = [];
    if (duplicates.has(item.id)) warnings.push(`Duplicate id '${item.id}': replies go to the first comment with this id`);
    if (item.parentId) {
      warnings.push(first.has(item.parentId) ? `Reply chain from '${item.id}' loops back on itself` : `Reply to missing comment '${item.parentId}'`);
    }
    const thread = { number: threads.length + 1, root: item, replies: [], warnings };
    threads.push(thread);
    threadOf.set(item, thread);
  }
  for (const item of items) {
    const root = roots.get(item);
    if (!root || root === item) continue;
    const thread = threadOf.get(root);
    if (!thread) continue;
    thread.replies.push(item);
    threadOf.set(item, thread);
    if (item.parentId && duplicates.has(item.parentId)) {
      thread.warnings.push(`Reply '${item.id}' targets duplicate id '${item.parentId}' and is shown under the first`);
    }
  }
  // Older files can hold a later reply before an earlier one.
  for (const { replies } of threads) {
    if (replies.every(({ createdAt }) => createdAt)) replies.sort((a, b) => Date.parse(a.createdAt!) - Date.parse(b.createdAt!) || 0);
  }
  return { threads, threadOf };
}

function reviewableItems(text: string, lifted: LiftedReviewLayer): { marks: ReviewMark[]; items: RfmReviewItem[] } {
  const index = extractRoughdraftReviewIndex(text);
  const marks = lifted.spans.map((span) => ({
    span,
    items: index.items.filter(({ offset }) => offset >= span.origin && offset < span.origin + span.raw.length),
  }));
  const endmatterStart = lifted.endmatter ? text.length - lifted.endmatter.length : Infinity;
  const live = new Set(marks.flatMap((mark) => mark.items));
  return { marks, items: index.items.filter((item) => live.has(item) || item.offset >= endmatterStart) };
}

const ENDMATTER_KEY = /^(?:answers|checklist|decisions|muse):/m;

function mayHoldReviewData(text: string): boolean {
  return hasReviewMarkSyntax(text) || text.includes("comments:") || ENDMATTER_KEY.test(text);
}

export function reviewableIds(text: string, pathOrFormat: string): Set<string> {
  if (!mayHoldReviewData(text)) return new Set();
  return new Set(reviewableItems(text, liftReviewLayer(text, pathOrFormat)).items.map((item) => item.id));
}

export function prepareReview(text: string, format: "md" | "mdx" = "mdx"): { source: string; view?: ReviewLayerView } {
  if (!mayHoldReviewData(text)) return { source: text };
  const lifted = liftReviewLayer(text, format);
  if (!lifted.spans.length && !lifted.endmatter) return { source: text };
  const { marks, items } = reviewableItems(text, lifted);
  let token = "\uE000mr";
  while (text.includes(token)) token += "r";
  const placeholder = new RegExp("<" + lifted.tag + ' n="(\\d+)" />', "g");
  const source = lifted.source.replace(placeholder, (_, digits) => {
    const anchor = token + digits + "\uE001";
    const inner = formattedHighlight(lifted.spans[Number(digits)]);
    // Leaving the passage in the document lets its bold, links and code render as usual.
    return inner === undefined ? anchor : anchor + inner + token + digits + "e\uE001";
  });
  return { source, view: { token, marks, ...buildReviewThreads(items), warnings: [] } };
}

export function reviewTitle(title: string, view?: ReviewLayerView): string {
  if (!view) return title;
  return title.replace(new RegExp(view.token + "(\\d+)(e?)\uE001", "gu"), (_, n, end) => {
    const { span } = view.marks[Number(n)];
    return end || formattedHighlight(span) !== undefined ? "" : plainText(span);
  });
}

/** `record` is the decision log, which stands between the document and its comments. */
export function renderReview(html: string, view?: ReviewLayerView, record = ""): string {
  if (!view) return html + record;
  const prefix = reviewIdPrefix("muse-review", collectHtmlIds(html));
  const content = placeTargets(resolveReviewMarks(html, view, prefix), view, prefix);
  return content + record + reviewSummaryHtml(view, prefix, "Review notes", content);
}

/** Puts the badge of each comment on built text where that text is now. */
function placeTargets(html: string, view: ReviewLayerView, prefix: string): string {
  const targeted = view.threads.flatMap((thread) => {
    const target = view.items?.[thread.number - 1].target;
    return target ? [{ thread, target }] : [];
  });
  if (!targeted.length) return html;
  const spots = readSpots(html);
  view.placements = new Map(targeted.map(({ thread, target }) => [thread.number, resolveTarget(spots, target)]));
  const badges = targeted.flatMap(({ thread }) => {
    const placement = view.placements!.get(thread.number)!;
    if (placement.status === "orphaned") return [];
    const { at, target } = placement.spot;
    const name = target.node === undefined ? "" : escapeHtml(target.node ? target.quote : "Whole diagram");
    return [{ at, html: `<span class="muse-review-spot" id="${prefix}-mark-${thread.number}">${name}${threadHtml(thread, prefix)}</span>` }];
  }).sort((a, b) => a.at - b.at);
  let out = "";
  let from = 0;
  for (const badge of badges) {
    out += html.slice(from, badge.at) + badge.html;
    from = badge.at;
  }
  return out + html.slice(from);
}

export function reviewIdPrefix(base: string, takenIds: Iterable<string>): string {
  const taken = [...takenIds];
  let prefix = base;
  for (let n = 2; taken.some((id) => id === prefix || id.startsWith(prefix + "-")); n += 1) prefix = `${base}-${n}`;
  return prefix;
}

function splitEscape(raw: string): { lead: string; mark: string } {
  const lead = raw.match(/^\\+/)?.[0] ?? "";
  return { lead, mark: raw.slice(lead.length) };
}

function visibleText(span: ReviewSpan): { lead: string; removed?: string; added?: string; highlighted?: string } {
  const { lead, mark } = splitEscape(span.raw);
  const highlight = mark.match(/^\{==([\s\S]*?)==\}/);
  if (highlight) return { lead, highlighted: highlight[1] };
  const addition = mark.match(/^\{\+\+([\s\S]*?)\+\+\}/);
  if (addition) return { lead, added: addition[1] };
  const deletion = mark.match(/^\{--([\s\S]*?)--\}/);
  if (deletion) return { lead, removed: deletion[1] };
  const substitution = mark.match(/^\{~~([\s\S]*?)~>([\s\S]*?)~~\}/);
  if (substitution) return { lead, removed: substitution[1], added: substitution[2] };
  return { lead };
}

/** The highlighted text when it has formatting to keep, for marks that stand in running text. */
function formattedHighlight(span: ReviewSpan): string | undefined {
  const { highlighted } = span.placeholder === "component" ? visibleText(span) : {};
  return highlighted !== undefined && /[*_`~[\\&]|\n/.test(highlighted) ? highlighted : undefined;
}

/** What a reader sees where the mark is, without formatting signs. */
export function visibleMarkText(span: ReviewSpan): string {
  const { lead, removed = "", added = "", highlighted } = visibleText(span);
  return lead + (highlighted === undefined ? removed + added : highlighted
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/\\([!-/:-@[-`{-~])/g, "$1").replace(/(\*\*|__|\*|`|~~)/g, ""));
}

function plainText(span: ReviewSpan): string {
  const text = visibleText(span);
  return text.lead + (text.highlighted ?? text.added ?? "");
}

function insideRawContext(html: string, at: number): "tag" | "code" | undefined {
  if (html.lastIndexOf("<", at) > html.lastIndexOf(">", at)) return "tag";
  for (const name of RAW_TEXT_ELEMENTS) {
    const open = html.lastIndexOf("<" + name, at);
    if (open !== -1 && open > html.lastIndexOf("</" + name, at) && /[\s>]/.test(html[open + name.length + 1] ?? "")) {
      return "code";
    }
  }
  return undefined;
}

function timeLabel(at: string | null): string {
  if (!at) return "";
  const match = at.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
  return `<time datetime="${escapeHtml(at)}">${escapeHtml(match ? match[1] + " " + match[2] : at)}</time>`;
}

function kindLabel(item: RfmReviewItem): string {
  if (item.kind === "reply") return "Reply";
  if (item.kind === "comment") return "Comment";
  if (item.suggestionKind === "addition") return "Suggested addition";
  if (item.suggestionKind === "deletion") return "Suggested deletion";
  return "Suggested change";
}

function noteHtml(item: RfmReviewItem): string {
  const status = item.status ? `<span class="muse-review-status">${escapeHtml(item.status)}</span>` : "";
  const body = item.kind === "suggestion"
    ? item.suggestionKind === "substitution"
      ? `<del>${escapeHtml(item.originalText ?? "")}</del> <ins>${escapeHtml(item.replacementText ?? item.text)}</ins>`
      : item.suggestionKind === "deletion" ? `<del>${escapeHtml(item.originalText ?? item.text)}</del>` : `<ins>${escapeHtml(item.text)}</ins>`
    : escapeHtml(item.text);
  return `<span class="muse-review-note" data-review-note="${escapeHtml(item.id)}" data-review-kind="${escapeHtml(item.kind)}"><span class="muse-review-meta"><strong>${escapeHtml(item.author ?? "Unknown")}</strong><span>${kindLabel(item)}</span>${timeLabel(item.createdAt)}${status}</span><span class="muse-review-text">${body}</span></span>`;
}

function warningsHtml(warnings: string[]): string {
  return warnings.map((warning) => `<span class="muse-review-warning">${escapeHtml(warning)}</span>`).join("");
}

function threadHtml(thread: ReviewThread, prefix: string): string {
  const id = `${prefix}-thread-${thread.number}`;
  const notes = [thread.root, ...thread.replies].map(noteHtml).join("");
  const replies = thread.replies.length ? ` and ${thread.replies.length} ${thread.replies.length === 1 ? "reply" : "replies"}` : "";
  const label = `${kindLabel(thread.root)} ${thread.number} by ${thread.root.author ?? "Unknown"}${replies}`;
  return `<button type="button" class="muse-review-badge" popovertarget="${id}" aria-label="${escapeHtml(label)}" data-review-badge="${escapeHtml(thread.root.id)}">${thread.number}${thread.replies.length ? `<span class="muse-review-badge-count">+${thread.replies.length}</span>` : ""}</button><span class="muse-review-thread" id="${id}" popover role="dialog" aria-label="${escapeHtml(label)}" data-review-thread="${escapeHtml(thread.root.id)}">${warningsHtml(thread.warnings)}${notes}</span>`;
}

/** The opening or closing half of a mark whose passage was rendered as part of the document. */
function formattedMarkHtml(html: string, at: number, closing: boolean, mark: ReviewMark, view: ReviewLayerView, prefix: string): string {
  if (insideRawContext(html, at)) return "";
  const n = view.marks.indexOf(mark);
  const from = html.indexOf(`${view.token}${n}\uE001`);
  const to = html.indexOf(`${view.token}${n}e\uE001`);
  const thread = mark.items.map((item) => view.threadOf.get(item)).find((candidate) => candidate !== undefined && mark.items.includes(candidate.root));
  // Tags that open inside the passage must close inside it, or <mark> would break the page.
  const balanced = from >= 0 && to > from && closesItsTags(html.slice(from, to));
  if (!closing) return balanced ? `<mark class="muse-review-mark"${thread ? ` id="${prefix}-mark-${thread.number}" data-review-id="${escapeHtml(thread.root.id)}"` : ""}>` : "";
  return (balanced ? "</mark>" : "") + (thread ? threadHtml(thread, prefix) : "");
}

function closesItsTags(html: string): boolean {
  const open: string[] = [];
  for (const [, slash, name] of html.matchAll(/<(\/?)([a-z][a-z0-9]*)\b[^>]*?>/gi)) {
    if (["br", "img", "input", "wbr"].includes(name)) continue;
    if (!slash) open.push(name);
    else if (open.pop() !== name) return false;
  }
  return open.length === 0;
}

function markHtml(mark: ReviewMark, view: ReviewLayerView, prefix: string): string {
  const thread = mark.items.map((item) => view.threadOf.get(item)).find((candidate) => candidate !== undefined && mark.items.includes(candidate.root));
  const reviewId = thread ? ` data-review-id="${escapeHtml(thread.root.id)}"` : "";
  const anchorId = thread ? ` id="${prefix}-mark-${thread.number}"` : "";
  const text = visibleText(mark.span);
  let inline = "";
  if (text.highlighted !== undefined) {
    inline = `<mark class="muse-review-mark"${anchorId}${reviewId}>${escapeHtml(text.highlighted)}</mark>`;
  } else if (text.removed !== undefined && text.added !== undefined) {
    inline = `<span class="muse-review-change"${anchorId}><del class="muse-review-del"${reviewId}>${escapeHtml(text.removed)}</del><ins class="muse-review-ins"${reviewId}>${escapeHtml(text.added)}</ins></span>`;
  } else if (text.removed !== undefined) {
    inline = `<del class="muse-review-del"${anchorId}${reviewId}>${escapeHtml(text.removed)}</del>`;
  } else if (text.added !== undefined) {
    inline = `<ins class="muse-review-ins"${anchorId}${reviewId}>${escapeHtml(text.added)}</ins>`;
  } else if (thread) {
    inline = `<span class="muse-review-pin"${anchorId}></span>`;
  }
  return escapeHtml(text.lead) + inline + (thread ? threadHtml(thread, prefix) : "");
}

export function resolveReviewMarks(html: string, view: ReviewLayerView | undefined, prefix: string): string {
  if (!view) return html;
  const pattern = new RegExp(view.token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(\\d+)(e?)\u{E001}", "gu");
  const placed = new Set<number>();
  return html.replace(pattern, (_match, digits: string, end: string, at: number) => {
    const mark = view.marks[Number(digits)];
    if (!mark) return "";
    if (formattedHighlight(mark.span) !== undefined) return formattedMarkHtml(html, at, Boolean(end), mark, view, prefix);
    const context = insideRawContext(html, at);
    if (context) return escapeHtml(mark.span.raw);
    if (placed.has(Number(digits))) return escapeHtml(plainText(mark.span));
    placed.add(Number(digits));
    return markHtml(mark, view, prefix);
  });
}

export const INTENT_LABELS: Record<Intent, string> = {
  issue: "Issue",
  suggestion: "Suggestion",
  question: "Question",
  nitpick: "Nitpick",
  todo: "To do",
  praise: "Praise",
};

function plural(count: number, one: string, many: string): string {
  return count ? `${count} ${count === 1 ? one : many}` : "";
}

function resolvedText(resolution: Resolution | undefined): string {
  if (!resolution) return "Resolved";
  return escapeHtml(`Resolved by ${resolution.by}, ${dayAndTime(resolution.at)}${resolution.note ? `: ${resolution.note.replace(/\.$/, "")}` : ""}`);
}

export function reviewSummaryHtml(view: ReviewLayerView | undefined, prefix: string, title: string, renderedHtml: string): string {
  if (!view || (view.threads.length === 0 && view.warnings.length === 0)) return "";
  const marked = new Set(view.marks.flatMap((mark) => mark.items));
  const row = (thread: ReviewThread) => {
    const notes = [thread.root, ...thread.replies].map(noteHtml).join("");
    const item = view.items?.[thread.number - 1];
    const label = escapeHtml(thread.root.anchorText ?? (item?.target ? describeTarget(item.target) : marked.has(thread.root) ? `Line ${thread.root.line}` : "The document"));
    const moved = view.placements?.get(thread.number)?.status === "moved" ? `<p class="muse-review-warning">This spot may have changed since the comment.</p>` : "";
    const effect = item?.status === "open" ? item.blocks ? "Blocks approval" : "Doesn't block approval" : resolvedText(item?.resolution);
    const meaning = item ? `<p class="muse-review-meaning">${INTENT_LABELS[item.intent]}. ${effect}.</p>` : "";
    const blocks = item?.status === "open" ? ` data-blocks="${item.blocks}"` : "";
    const target = `${prefix}-mark-${thread.number}`;
    const quote = renderedHtml.includes(`id="${target}"`)
      ? `<a class="muse-review-quote" href="#${target}">${label}</a>`
      : `<span class="muse-review-quote">${label}</span>`;
    return `<li data-review-summary="${escapeHtml(thread.root.id)}"${blocks}><span class="muse-review-summary-number">${thread.number}</span><div>${quote}${moved}${meaning}${warningsHtml(thread.warnings)}${notes}</div></li>`;
  };
  const list = (threads: ReviewThread[]) => threads.length ? `<ol class="muse-review-summary-list">${threads.map(row).join("")}</ol>` : "";
  const isUnplaced = (thread: ReviewThread) => view.placements?.get(thread.number)?.status === "orphaned";
  const groupOf = (thread: ReviewThread) => {
    if (isUnplaced(thread)) return "unplaced";
    const item = view.items?.[thread.number - 1];
    return item?.answered === undefined || item.status === "resolved" ? "comments" : item.answered ? "answered" : "unanswered";
  };
  const group = (name: string, heading: string, lead = "") => {
    const found = list(view.threads.filter((thread) => groupOf(thread) === name));
    return found && `<h3>${heading}</h3>${lead}${found}`;
  };
  const suggestions = view.threads.filter((thread) => thread.root.kind === "suggestion").length;
  const counts = [plural(view.threads.length - suggestions, "comment", "comments"), plural(suggestions, "suggestion", "suggestions")].filter(Boolean).join(", ");
  const lead = counts ? `<p>${counts} in the source file.</p>` : "";
  const warnings = view.warnings.length ? `<div class="muse-review-warnings">${warningsHtml(view.warnings)}</div>` : "";
  return `<section class="doc muse-review-summary" id="${prefix}-summary" aria-labelledby="${prefix}-summary-title"><h2 id="${prefix}-summary-title">${escapeHtml(title)}</h2>${lead}${warnings}${list(view.threads.filter((thread) => groupOf(thread) === "comments"))}${group("unanswered", "Questions without an answer")}${group("answered", "Answered questions")}${group("unplaced", "Unplaced", "<p>What these comments were about is no longer in the document.</p>")}</section>`;
}
