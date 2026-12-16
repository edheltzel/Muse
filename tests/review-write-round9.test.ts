import { describe, expect, test } from "bun:test";
import {
  appendRoughdraftDocumentComment,
  extractRoughdraftReviewIndex,
  validateRoughdraftMarkdown,
} from "../plugins/Muse/vendor/rfm/src/index";
import {
  liftReviewLayer,
  restoreReviewLayer,
} from "../plugins/Muse/skills/do-muse/tools/interactive-plan/review-layer";
import { appendMuseReply } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/review-write";

const reply = {
  parentId: "c1",
  id: "c2",
  message: "answer",
  author: "AI",
  at: "2026-04-28T12:01:00Z",
};
const doc = (body: string) =>
  appendRoughdraftDocumentComment(body, {
    message: "note",
    author: "ed",
    at: "2026-04-28T12:00:00Z",
  });

describe("round 9", () => {
  for (const fence of ["~~~js", "```js"]) {
    test("RFM-36 a reply that would become code is refused (" + fence + ")", () => {
      expect(() => appendMuseReply(doc(fence + "\nfoo\n"), reply)).toThrow(/reply/);
    });
  }
  test("RFM-36 a normal reply is indexed under its parent", () => {
    const out = appendMuseReply(doc("Body\n"), reply);
    expect(extractRoughdraftReviewIndex(out).items.find((i) => i.id === "c2")).toMatchObject({
      parentId: "c1",
    });
  });
  test("RFM-37 CRLF document reply keeps CRLF pairs intact", () => {
    const base = doc("Body\n").replaceAll("\n", "\r\n");
    const out = appendMuseReply(base, reply);
    expect(out.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/);
    expect(validateRoughdraftMarkdown(out).errors).toEqual([]);
    expect(extractRoughdraftReviewIndex(out).items.find((i) => i.id === "c2")).toMatchObject({
      parentId: "c1",
    });
    const lifted = liftReviewLayer(out);
    expect(restoreReviewLayer(lifted.source, lifted)).toBe(out);
  });
  for (const fence of ["~~~", "```"]) {
    test("RFM-35 unindexed highlight in a quoted fence stays (" + fence + ")", () => {
      const text = "> " + fence + "\n> a{==hi==}\n> " + fence + "\n";
      const lifted = liftReviewLayer(text);
      expect(lifted.source).toContain("{==hi==}");
      expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
    });
  }
  test("RFM-35 an indexed mark in a quoted tilde fence is still lifted", () => {
    const text = "> ~~~\n> a {>>x<<}{#c1}\n> ~~~\n";
    const lifted = liftReviewLayer(text);
    expect(lifted.spans).toHaveLength(1);
    expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
  });
});
