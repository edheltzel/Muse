import { randomUUID } from "node:crypto";
import { lstat, readFile, rename, rm, writeFile } from "node:fs/promises";
import { basename, dirname, extname, join } from "node:path";
import { appendRoughdraftDocumentComment, extractRoughdraftReviewIndex, markRoughdraftResolved, validateRoughdraftMarkdown } from "../../../../vendor/rfm/src/index";
import { askedOf, savedAnswer, type ReviewCheck, type ReviewParts, type ReviewQuestion } from "../../../../components/review-context";
import { findSpot, readSpots, type Picked, type Target } from "./anchoring";
import { formatAgentHandoffMarkdown } from "./handoff";
import { parseFrontmatter } from "./mdx-loader";
import { acquirePlanLock } from "./plan-lock";
import { editWithoutMuseData, isIntent, readCommentMeta, readReviewData, setReviewValue, type CommentMeta } from "./review-data";
import { frontmatterLength, liftReviewLayer, reviewSourceFormat } from "./review-layer";
import { readiness, reviewItems, type Readiness, type ReviewItem } from "./review-readiness";
import { saveVersion } from "./revisions";
import { findPassage } from "./passage";
import { decisionLog, describeDecision } from "./decision-log";
import { hasReviewMarkSyntax, prepareReview, reviewableIds } from "./review-render";
import { appendMuseReply } from "./review-write";
import { validateAgentHandoff, type AgentHandoff } from "./schema";

export function version(text: string) {
  return new Bun.CryptoHasher("sha256").update(text).digest("hex");
}

export interface Feedback extends Picked {
  action: "comment" | "suggest" | "reply" | "resolve" | "block" | "answer" | "why" | "check" | "approve" | "done";
  message: string;
  targetId?: string;
  intent?: string;
  blocks?: boolean;
  /** The words the reviewer saw when they answered or ticked. */
  asked?: string;
  version: string;
}

/** The page the feedback was written on. */
export interface ReviewedPage {
  parts: ReviewParts;
  content: string;
}

export type Outcome = "approved" | "approved_with_notes" | "changes_requested";

export interface SavedFeedback {
  fileVersion: string;
  summary: ReturnType<typeof extractRoughdraftReviewIndex>["summary"];
  items: ReviewItem[];
  readiness: Readiness;
  outcome?: Outcome;
  handoff?: { json: string; markdown: string };
  /** Said to the reviewer when the review is saved but something beside it is not. */
  warning?: string;
}

function refuseOtherWords(item: ReviewQuestion | ReviewCheck, asked?: string) {
  if (asked !== undefined && asked !== askedOf(item)) throw new Error(`This changed while you answered. It now reads: ${askedOf(item)}`);
}

function applyValue(text: string, { action, targetId, message, asked }: Feedback, parts: ReviewParts, author: string) {
  if (action === "check") {
    const item = parts.checks.find(({ id }) => id === targetId);
    if (!item) throw new Error("This checklist item is not in the document.");
    refuseOtherWords(item, asked);
    const checked = message === "true";
    const next = setReviewValue(text, "checklist", item.id, checked ? true : undefined);
    return setReviewValue(next, "decisions", item.id, checked ? { by: author, at: new Date().toISOString(), asked: askedOf(item) } : undefined);
  }
  const question = parts.questions.find((item) => item.id === targetId);
  if (!question) throw new Error("This question is not in the document.");
  refuseOtherWords(question, asked);
  if (action === "answer" && question.options && message && !question.options.includes(message)) throw new Error("Choose one of the listed options.");
  const answer = message.trim();
  if (hasReviewMarkSyntax(answer)) throw new Error("Use plain text without review marks.");
  const data = readReviewData(text);
  if (action === "why") {
    const decision = Object.hasOwn(data.decisions, question.id) ? data.decisions[question.id] : undefined;
    if (!decision) throw new Error("Answer the question first.");
    return setReviewValue(text, "decisions", question.id, { by: decision.by, at: decision.at, ...(answer ? { why: answer } : {}), ...(decision.asked === undefined ? {} : { asked: decision.asked }) });
  }
  if (answer ? savedAnswer(data, question) === answer : !Object.hasOwn(data.answers, question.id)) return text;
  // A reason belongs to one answer, so it goes when the answer changes.
  const next = setReviewValue(text, "answers", question.id, answer || undefined);
  return setReviewValue(next, "decisions", question.id, answer ? { by: author, at: new Date().toISOString(), asked: askedOf(question) } : undefined);
}

function setMeta(text: string, id: string, change: CommentMeta) {
  const meta = readCommentMeta(text);
  const { intent, blocks, target, resolution } = { ...(Object.hasOwn(meta, id) ? meta[id] : {}), ...change };
  const saved = { ...(intent ? { intent } : {}), ...(blocks === false ? { blocks } : {}), ...(target ? { target } : {}), ...(resolution ? { resolution } : {}) };
  return setReviewValue(text, "muse", id, Object.keys(saved).length ? saved : undefined);
}

const REVIEW_DELIMITER = /\{(?:>>|\+\+|--|~~|==|#|@)|(?:<<|\+\+|--|~~|==)\}|~>/;

function applyMark(text: string, file: string, input: Feedback, id: string, author: string) {
  const { action, targetId, place } = input;
  const message = input.message.trim().replace(/\s*\n\s*/g, " ");
  const format = reviewSourceFormat(file);
  const at = new Date().toISOString();
  const overall = action === "done" || action === "approve";
  if ((action === "resolve" || action === "reply") && targetId && !reviewableIds(text, file).has(targetId)) {
    throw new Error("The target is not a review comment in this document.");
  }
  if (action === "resolve" && targetId) return markRoughdraftResolved(text, { targetId });
  if (overall && !message) return text;
  if (!message) throw new Error("Enter feedback first.");
  if (action === "reply" && targetId) return appendMuseReply(text, { parentId: targetId, message, id, author, at }, format);
  if (overall || (action === "comment" && !place)) {
    return appendRoughdraftDocumentComment(text, { message, author, at, id });
  }
  if (!place || (action !== "comment" && action !== "suggest")) throw new Error("Select a passage first.");
  if (REVIEW_DELIMITER.test(message)) throw new Error("Use plain text without review marks.");
  const range = findPassage(text, format, place);
  if (!range) throw new Error("That passage changed or is not part of the text. Select it again.");
  const { start: offset, end } = range;
  const selection = text.slice(offset, end);
  if (REVIEW_DELIMITER.test(selection)) throw new Error("This passage already has a comment. Reply to it instead.");
  const mark = (action === "comment" ? "{==" + selection + "==}{>>" + message + "<<}" : "{~~" + selection + "~>" + message + "~~}") +
    '{id="' + id + '" by="' + author + '" at="' + at + '"}';
  const next = text.slice(0, offset) + mark + text.slice(end);
  const lifted = liftReviewLayer(next, format);
  if (!lifted.spans.some(span => span.origin === offset && span.raw === mark && span.placeholder === "component") ||
      !extractRoughdraftReviewIndex(next).items.some(item => item.id === id)) {
    throw new Error("This passage cannot safely hold a review mark.");
  }
  return next;
}

/** Text the page builds from data has no place in the source for a mark, so its comment stores where it was. */
function builtTarget(text: string, file: string, { action, place, part, lines }: Feedback, content: string): Target | undefined {
  if (!part && !lines && !place) return undefined;
  const spots = readSpots(content);
  if (place && findPassage(text, reviewSourceFormat(file), place, spots.flatMap((spot) => spot.text ?? []))) return undefined;
  const spot = findSpot(spots, { place, part, lines });
  if (!spot) throw new Error("That passage changed or is not part of the text. Select it again.");
  if (action === "suggest") throw new Error("This cannot be replaced from here. Write a comment on it instead.");
  return spot.target;
}

function applyFeedback(text: string, file: string, input: Feedback, { parts, content }: ReviewedPage, author: string) {
  const { action, targetId, intent } = input;
  if (action === "answer" || action === "why" || action === "check") return applyValue(text, input, parts, author);
  if (action === "block") {
    if (!targetId || !reviewableIds(text, file).has(targetId)) throw new Error("The target is not a review comment in this document.");
    return setMeta(text, targetId, { blocks: input.blocks !== false });
  }
  if (intent !== undefined && !isIntent(intent)) throw new Error("Unknown kind of comment.");
  const id = "c" + randomUUID().replaceAll("-", "");
  const target = action === "comment" || action === "suggest" ? builtTarget(text, file, input, content) : undefined;
  const next = editWithoutMuseData(text, (bare) => applyMark(bare, file, target ? { ...input, place: undefined } : input, id, author));
  if (next === text || action === "reply") return next;
  if (action === "resolve") {
    const note = input.message.trim().replace(/\s*\n\s*/g, " ");
    if (hasReviewMarkSyntax(note)) throw new Error("Use plain text without review marks.");
    return setMeta(next, targetId!, { resolution: { by: author, at: new Date().toISOString(), ...(note ? { note } : {}) } });
  }
  return setMeta(next, id, { target, intent: action === "comment" && isIntent(intent) ? intent : undefined, blocks: action !== "approve" && input.blocks !== false });
}

/** Boards read `status:` from the frontmatter. It changes only where the author wrote one of these words. */
function setStatus(text: string, status: "approved" | "review", onlyApproved: boolean) {
  const end = frontmatterLength(text);
  return text.slice(0, end).replace(onlyApproved ? /^(status:[ \t]*)approved(?=[ \t]*\r?$)/m : /^(status:[ \t]*)(?:draft|review|approved)(?=[ \t]*\r?$)/m, `$1${status}`) + text.slice(end);
}

/** `plan.md` and `plan.mdx` own `agent-handoff.*`; other files get their own name. */
export function handoffPaths(file: string) {
  const stem = basename(file, extname(file));
  const base = join(dirname(file), stem === "plan" ? "agent-handoff" : stem + ".agent-handoff");
  return { json: base + ".json", markdown: base + ".md" };
}

async function existing(path: string): Promise<string | undefined> {
  try {
    if ((await lstat(path)).isDirectory()) throw new Error(`Cannot approve: ${path} is a folder.`);
    return await readFile(path, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw error;
  }
}

function createHandoff(file: string, text: string, items: ReviewItem[], parts: ReviewParts): AgentHandoff {
  const { frontmatter } = parseFrontmatter(text);
  const data = readReviewData(text);
  const handoff: AgentHandoff = {
    status: "approved",
    planSlug: frontmatter.slug || basename(file, extname(file)),
    planPath: file,
    approvedAt: new Date().toISOString(),
    approvedScope: parts.scope,
    decisions: [...parts.decisions, ...decisionLog(parts, data).map(describeDecision)],
    answers: Object.fromEntries(parts.questions.flatMap((question) => { const answer = savedAnswer(data, question); return answer === undefined ? [] : [[question.id, answer]]; })),
    implementationEntry: file,
    approvalDigest: version(text),
    verification: parts.checks.map((item) => item.label),
    openRisks: parts.risks,
    notes: items.filter((item) => item.status === "open").map((item) =>
      `${item.intent}${item.anchor ? ` on "${item.anchor}"` : ""}: ${item.text}`),
  };
  const errors = validateAgentHandoff(handoff);
  if (errors.length) throw new Error(errors.join("\n"));
  return handoff;
}

export async function saveFeedback(file: string, input: Feedback, page: ReviewedPage, author = "Reviewer"): Promise<SavedFeedback> {
  const { parts } = page;
  const dir = dirname(file);
  const lock = await acquirePlanLock(dir);
  const replace = async (path: string, text: string, mode: number, check?: () => Promise<void>) => {
    const temp = join(dir, ".muse-" + randomUUID());
    try {
      await writeFile(temp, text, { flag: "wx", mode });
      await lock.assertOwned();
      await check?.();
      await rename(temp, path);
    } finally {
      await rm(temp, { force: true });
    }
  };
  try {
    const stat = await lstat(file);
    if (!stat.isFile() || stat.nlink !== 1) throw new Error("Review requires a regular, unlinked file.");
    const bytes = await readFile(file);
    const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
    if (version(text) !== input.version) throw new Error("File changed. Reload before submitting feedback.");
    let next = applyFeedback(text, file, input, page, author);
    const sends = input.action === "approve" || input.action === "done";
    // An approval is for the bytes in its digest. Any change ends it, a reply too.
    if (sends || next !== text) next = setStatus(next, input.action === "approve" ? "approved" : "review", !sends);
    const validation = validateRoughdraftMarkdown(next);
    if (!validation.ok) throw new Error(validation.errors[0].message);
    liftReviewLayer(next, file);
    const items = reviewItems(prepareReview(next, reviewSourceFormat(file)).view?.threads ?? [], readCommentMeta(next));
    const ready = readiness(items, parts, readReviewData(next));
    if (input.action === "approve" && ready.blockers.length) throw new Error("Cannot approve yet. " + ready.blockers.join(". ") + ".");
    const mode = stat.mode & 0o777;
    const paths = handoffPaths(file);
    // Built before anything is written: a handoff that is not valid must leave no trace of an approval.
    const handoff = input.action === "approve" ? createHandoff(file, next, items, parts) : undefined;
    const previous = handoff && { json: await existing(paths.json), markdown: await existing(paths.markdown) };
    try {
      // The document comes last. Whatever fails before it, no document calls itself approved.
      if (handoff) {
        await replace(paths.json, JSON.stringify(handoff, null, 2) + "\n", mode);
        await replace(paths.markdown, formatAgentHandoffMarkdown(handoff), mode);
      }
      if (text !== next) {
        await replace(file, next, mode, async () => {
          if (!(await readFile(file)).equals(bytes)) throw new Error("File changed. Reload before submitting feedback.");
        });
      }
    } catch (error) {
      if (previous) for (const key of ["json", "markdown"] as const) {
        const undo = async () => {
          if (await existing(paths[key]) === previous[key]) return;
          if (previous[key] === undefined) await rm(paths[key], { force: true });
          else await replace(paths[key], previous[key], mode);
        };
        // One that stays has the digest of a text that was never written, so it approves nothing.
        await undo().catch((problem: Error) => console.error(`Muse could not take back ${paths[key]}: ${problem.message}`));
      }
      throw error;
    }
    const saved: SavedFeedback = { fileVersion: version(next), // RFM counts replies here too, which reads as open work after everything is resolved.
      summary: { ...extractRoughdraftReviewIndex(next).summary, unresolved: items.filter((item) => item.status === "open").length }, items, readiness: ready };
    if (input.action === "done" || input.action === "approve") {
      // The review is in the file already. A folder that cannot hold versions must not fail it.
      await saveVersion(file, next, { author, summary: input.action === "approve" ? "Approved" : "Review sent" })
        .catch((error: Error) => { saved.warning = `Muse could not save a version of this text: ${error.message}`; });
    }
    if (handoff) {
      saved.outcome = ready.notes ? "approved_with_notes" : "approved";
      saved.handoff = paths;
    } else if (input.action === "done" && items.some((item) => item.status === "open" && item.blocks)) {
      saved.outcome = "changes_requested";
    }
    return saved;
  } finally {
    await lock.release();
  }
}
