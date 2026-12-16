import {
  extractRoughdraftReviewIndex,
  validateRoughdraftMarkdown,
} from "../../../../../../vendor/rfm/src/index";

export interface MuseReply {
  parentId: string;
  id: string;
  message: string;
  author: string;
  at: string;
}

const ATTRIBUTE_VALUE = /^[^"\\\r\n]*$/;

export function appendMuseReply(text: string, reply: MuseReply): string {
  if (reply.message.includes("<<}"))
    throw new Error("reply text must not contain the comment close delimiter");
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
  const inline =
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
  let at = documentLevel ? parent.offset : parent.endOffset;
  if (documentLevel && text[at - 1] === "\r") at -= 1;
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
  return next;
}
