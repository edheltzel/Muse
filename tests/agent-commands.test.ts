import { afterEach, expect, test } from "bun:test";
import { readFile, writeFile } from "node:fs/promises";

import { changeThread } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/agent-commands";
import { validateRoughdraftMarkdown } from "../plugins/Muse/vendor/rfm/src/index";
import { passage, removeReviewFiles, reviewFile, saveReview } from "./support/live-review";
import { withHome } from "./support/muse-command";

afterEach(removeReviewFiles);

async function commented(name = "plan.mdx") {
  const file = await reviewFile("# Plan\n\nA careful launch.\n", name);
  const { items, text } = await saveReview(file, { action: "comment", message: "When?", place: passage("careful") });
  return { file, id: items[0].id, text };
}

test("reply and resolve work without a server and leave valid RFM", async () => {
  await withHome(async ({ muse }) => {
    for (const name of ["plan.md", "plan.mdx"]) {
      const { file, id } = await commented(name);
      const replied = await muse("reply", file, id, "--message", "On\nMonday", "--author", "Claude", "--json");
      expect(replied.json().item).toMatchObject({ id, status: "open", owner: "reviewer", replies: [{ author: "Claude", text: "On Monday" }] });
      expect((await muse("reply", file, id, "--message", "Or Tuesday")).out).toBe(`Replied to ${id} in ${replied.json().path}`);
      const resolved = (await muse("resolve", file, id, "--json")).json();
      expect(resolved.item).toMatchObject({ status: "resolved", replies: [{ author: "Claude" }, { author: "Agent", text: "Or Tuesday" }] });
      const { summary } = await saveReview(file, { action: "done", message: "" });
      expect(summary).toMatchObject({ comments: 1, replies: 2, unresolved: 0 });
      expect(validateRoughdraftMarkdown(await readFile(file, "utf8")).errors).toEqual([]);
    }
    expect((await muse("status", "--json")).json().running).toBe(false);
  });
}, 30000);

test("replies stay in the order they were written, also in older files", async () => {
  const { file, id } = await commented();
  await saveReview(file, { action: "reply", targetId: id, message: "one" });
  await saveReview(file, { action: "reply", targetId: id, message: "two" });
  const { text, items } = await saveReview(file, { action: "reply", targetId: id, message: "three" });
  expect(items[0].replies.map((reply) => reply.text)).toEqual(["one", "two", "three"]);
  expect(text.match(/\{>>(one|two|three)<<\}/g)).toEqual(["{>>one<<}", "{>>two<<}", "{>>three<<}"]);
  const marks = text.match(/\{>>(?:one|two|three)<<\}\{[^}]*\}/g)!;
  await writeFile(file, text.replace(marks.join(""), [...marks].reverse().join("")));
  const older = await saveReview(file, { action: "block", targetId: id, message: "", blocks: false });
  expect(older.items[0].replies.map((reply) => reply.text)).toEqual(["one", "two", "three"]);
});

test("an open page hears about a reply", async () => {
  const { file, id } = await commented();
  await withHome(async ({ muse }) => {
    const { err: url } = await muse("open", file, "--no-open", "--no-watch");
    const reader = (await fetch(url + "/events")).body!.getReader();
    const next = async () => JSON.parse(new TextDecoder().decode((await reader.read()).value).slice("data: ".length));
    const { version } = await next();
    await muse("reply", file, id, "--message", "On Monday");
    expect((await next()).version).not.toBe(version);
    expect(await (await fetch(url)).text()).toContain("On Monday");
    await reader.cancel();
  });
}, 30000);

test("bad input changes nothing", async () => {
  const { file, id, text } = await commented();
  await withHome(async ({ muse }) => {
    const cases: [string[], string][] = [
      [["reply", file, "c-none", "--message", "x"], "not a review comment"],
      [["resolve", file, "c-none"], "not a review comment"],
      [["reply", file, id, "--message", "  "], "Enter feedback first"],
      [["reply", file, id, "--message", "a <<} b"], "close delimiter"],
      [["reply", file, id, "--message", "x", "--author", 'a"b'], "must not contain quotes"],
      [["reply", file, id], "Usage"],
      [["resolve", file, id, "--message", "x"], "Usage"],
    ];
    for (const [args, message] of cases) {
      const result = await muse(...args);
      expect([args, result.code, result.err.includes(message)]).toEqual([args, 1, true]);
    }
    expect(await readFile(file, "utf8")).toBe(text);
  });
}, 30000);

test("a file that changes during the write keeps both changes", async () => {
  const { file, id } = await commented();
  const { log } = console;
  console.log = () => {};
  try {
    // Another writer saves again and again while the replies are written.
    let edits = 0;
    const replies = (async () => {
      for (const n of [1, 2, 3]) await changeThread("reply", [file, id, "--message", `Reply ${n}`]);
    })();
    const editor = (async () => {
      while (edits < 3) {
        const now = await readFile(file, "utf8");
        const saved = await saveReview(file, { action: "comment", message: `Note ${edits + 1}` }).catch(() => undefined);
        if (saved && saved.text !== now) edits += 1;
      }
    })();
    await Promise.all([replies, editor]);
  } finally {
    console.log = log;
  }
  const text = await readFile(file, "utf8");
  for (const n of [1, 2, 3]) {
    expect(text).toContain(`Reply ${n}`);
    expect(text).toContain(`Note ${n}`);
  }
  await writeFile(file, text);
}, 30000);
