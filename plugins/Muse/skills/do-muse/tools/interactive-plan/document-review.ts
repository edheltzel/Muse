import { randomUUID } from "node:crypto";
import { lstat, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { appendRoughdraftDocumentComment, extractRoughdraftReviewIndex, markRoughdraftResolved, validateRoughdraftMarkdown } from "../../../../vendor/rfm/src/index";
import type { ReviewParts } from "../../../../components/review-context";
import { acquirePlanLock } from "./plan-lock";
import { editWithoutMuseData, setReviewValue } from "./review-data";
import { liftReviewLayer, reviewSourceFormat } from "./review-layer";
import { hasReviewMarkSyntax, reviewableIds } from "./review-render";
import { appendMuseReply } from "./review-write";

export function version(text: string) {
  return new Bun.CryptoHasher("sha256").update(text).digest("hex");
}

export interface Feedback {
  action: "comment" | "suggest" | "reply" | "resolve" | "done" | "answer" | "check";
  message: string;
  selection?: string;
  targetId?: string;
  version: string;
}

function applyValue(text: string, { action, targetId, message }: Feedback, parts: ReviewParts) {
  if (action === "check") {
    if (!parts.checks.some((item) => item.id === targetId)) throw new Error("This checklist item is not in the document.");
    return setReviewValue(text, "checklist", targetId!, message === "true" ? true : undefined);
  }
  const question = parts.questions.find((item) => item.id === targetId);
  if (!question) throw new Error("This question is not in the document.");
  if (question.options && message && !question.options.includes(message)) throw new Error("Choose one of the listed options.");
  const answer = message.trim();
  if (hasReviewMarkSyntax(answer)) throw new Error("Use plain text without review marks.");
  return setReviewValue(text, "answers", question.id, answer || undefined);
}

function applyFeedback(text: string, file: string, input: Feedback) {
  const { action, targetId, selection } = input;
  const message = input.message.trim();
  const format = reviewSourceFormat(file);
  const author = "Reviewer";
  const at = new Date().toISOString();
  const id = "c" + randomUUID().replaceAll("-", "");
  if ((action === "resolve" || action === "reply") && targetId && !reviewableIds(text, file).has(targetId)) {
    throw new Error("The target is not a review comment in this document.");
  }
  if (action === "resolve" && targetId) return markRoughdraftResolved(text, { targetId });
  if (action === "done" && !message) return text;
  if (!message) throw new Error("Enter feedback first.");
  if (action === "reply" && targetId) return appendMuseReply(text, { parentId: targetId, message, id, author, at }, format);
  if (action === "done" || (action === "comment" && !selection)) {
    return appendRoughdraftDocumentComment(text, { message, author, at, id });
  }
  if (!selection || (action !== "comment" && action !== "suggest")) throw new Error("Select a passage first.");
  const offset = text.indexOf(selection);
  if (offset < 0 || text.lastIndexOf(selection) !== offset || /[{}<>\r\n]/.test(selection)) {
    throw new Error("Select a unique passage of plain text on one line.");
  }
  if (/[{}\r\n]|~>/.test(message)) throw new Error("Use plain text without review delimiters.");
  const mark = (action === "comment" ? "{==" + selection + "==}{>>" + message + "<<}" : "{~~" + selection + "~>" + message + "~~}") +
    '{id="' + id + '" by="' + author + '" at="' + at + '"}';
  const next = text.slice(0, offset) + mark + text.slice(offset + selection.length);
  const lifted = liftReviewLayer(next, format);
  if (!lifted.spans.some(span => span.origin === offset && span.raw === mark && span.placeholder === "component") ||
      !extractRoughdraftReviewIndex(next).items.some(item => item.id === id)) {
    throw new Error("This passage cannot safely hold a review mark.");
  }
  return next;
}

export async function saveFeedback(file: string, input: Feedback, parts: ReviewParts) {
  const dir = dirname(file);
  const lock = await acquirePlanLock(dir);
  try {
    const stat = await lstat(file);
    if (!stat.isFile() || stat.nlink !== 1) throw new Error("Review requires a regular, unlinked file.");
    const bytes = await readFile(file);
    const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
    if (version(text) !== input.version) throw new Error("File changed. Reload before submitting feedback.");
    const next = input.action === "answer" || input.action === "check"
      ? applyValue(text, input, parts)
      : editWithoutMuseData(text, (bare) => applyFeedback(bare, file, input));
    const validation = validateRoughdraftMarkdown(next);
    if (!validation.ok) throw new Error(validation.errors[0].message);
    liftReviewLayer(next, file);
    if (text !== next) {
      const temp = join(dir, ".muse-" + randomUUID());
      try {
        await writeFile(temp, next, { flag: "wx", mode: stat.mode & 0o777 });
        await lock.assertOwned();
        if (!(await readFile(file)).equals(bytes)) throw new Error("File changed. Reload before submitting feedback.");
        await rename(temp, file);
      } finally {
        await rm(temp, { force: true });
      }
    }
    return { fileVersion: version(next), summary: extractRoughdraftReviewIndex(next).summary };
  } finally {
    await lock.release();
  }
}
