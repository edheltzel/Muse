import {
  extractRoughdraftReviewIndex,
  validateRoughdraftMarkdown,
} from "../../../../vendor/rfm/src/index";

import { liftReviewLayer, type ReviewSourceFormat } from "./review-layer";

export interface MuseReply {
  parentId: string;
  id: string;
  message: string;
  author: string;
  at: string;
}

const CLOSE_DELIMITERS = ["<<}", "++}", "--}", "==}", "~~}"];
const ATTRIBUTE_VALUE = /^[^"\\\r\n]*$/;

export function appendMuseReply(
  text: string,
  reply: MuseReply,
  format: ReviewSourceFormat = "mdx",
): string {
  if (CLOSE_DELIMITERS.some((delimiter) => reply.message.includes(delimiter)))
    throw new Error("reply text must not contain a mark close delimiter (<<} ++} --} ==} ~~})");
  for (const value of [reply.id, reply.parentId, reply.author, reply.at]) {
    if (!ATTRIBUTE_VALUE.test(value))
      throw new Error("reply metadata must not contain quotes, backslashes or newlines");
  }
  const index = extractRoughdraftReviewIndex(text);
  const parent = index.items.find((item) => item.id === reply.parentId);
  if (!parent) throw new Error("review item not found: " + reply.parentId);
  const documentLevel = parent.endOffset <= parent.offset;
  if (index.items.some((item) => item.id === reply.id))
    throw new Error("review id already used: " + reply.id);
  let at = documentLevel ? parent.offset : parent.endOffset;
  // Replies follow the comment one after the other, the oldest first.
  for (let next; !documentLevel && (next = index.items.find((item) => item.offset === at && item.parentId === reply.parentId)); ) at = next.endOffset;
  if (documentLevel && text[at - 1] === "\r") at -= 1;
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const before = text.slice(0, at);
  const prefix =
    !documentLevel || at === 0
      ? ""
      : /(?:\r?\n){2}$/.test(before)
        ? ""
        : /\r?\n$/.test(before)
          ? eol
          : eol + eol;
  const inline =
    prefix +
    "{>>" +
    reply.message +
    '<<}{id="' +
    reply.id +
    '" re="' +
    reply.parentId +
    '" by="' +
    reply.author +
    '" at="' +
    reply.at +
    '"}';
  const next = text.slice(0, at) + inline + text.slice(at);
  const written = extractRoughdraftReviewIndex(next).items.find((item) => item.id === reply.id);
  if (!written || written.parentId !== reply.parentId)
    throw new Error(
      "reply would not be indexed under " + reply.parentId + " (it may land in code)",
    );
  const result = validateRoughdraftMarkdown(next);
  if (!result.ok)
    throw new Error(
      "reply would make the file invalid RFM: " +
        result.errors.map((error) => error.code).join(", "),
    );
  let lifted;
  try {
    lifted = liftReviewLayer(next, format);
  } catch (error) {
    throw new Error("reply would not lift cleanly: " + String(error));
  }
  const replyStart = at + prefix.length;
  const replyEnd = at + inline.length;
  const covers = (start: number, end: number): boolean =>
    lifted.spans.some((span) => span.origin <= start && span.origin + span.raw.length >= end);
  if (!covers(replyStart, replyEnd)) {
    throw new Error(
      "reply " + reply.id + " would not be a lifted review mark (frontmatter, code or HTML)",
    );
  }
  if (!documentLevel && !covers(parent.offset, parent.endOffset)) {
    throw new Error("reply parent " + reply.parentId + " is not a lifted review mark");
  }
  return next;
}
