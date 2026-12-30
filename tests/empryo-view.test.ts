import { afterEach, describe, expect, test } from "bun:test";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

import { showView } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/show-view";
import { version } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/document-review";
import { removeReviewFiles, reviewFile, saveReview } from "./support/live-review";
import { withHome } from "./support/muse-command";

afterEach(removeReviewFiles);

const plan = `---
title: Retry charges
status: review
---

# Retry charges

Charges run again.

<Ask label="Questions">
rollout | Where do we start? | required | One region; All regions
owner | Who is on call? | advisory
</Ask>

<Checklist label="Checks">
rollback | Turning it off works | required
</Checklist>
`;

const board = JSON.parse(await readFile(join(import.meta.dir, "../plugins/Muse/skills/do-muse/templates/empryo-plans.json"), "utf8"));

describe("muse show-view", () => {
  test("says where the review stands and asks what is open", async () => {
    const file = await reviewFile(plan);
    const { show, questions } = await showView(file);
    expect(show).toEqual({
      title: "Retry charges",
      summary: "Retry charges: 2 left before approval",
      blocks: [
        { kind: "stats", items: [{ label: "Status", value: "review" }, { label: "Open comments", value: "0" }, { label: "Open questions", value: "2" }, { label: "Unchecked", value: "1" }] },
        { kind: "callout", tone: "warn", title: "Not ready to approve", text: "Not answered: Where do we start?\nNot checked: Turning it off works" },
        { kind: "markdown", text: "**Answer in your own words**\n\n- Who is on call?" },
        { kind: "choices", questions: [{ label: "Where do we start?", options: ["One region", "All regions"] }], submit: "Send answers" },
      ],
    });
    expect(questions).toEqual([{ id: "rollout", label: "Where do we start?" }, { id: "owner", label: "Who is on call?" }]);
  });

  test("text from the document cannot become a formula, a link or a picture on the card", async () => {
    const file = await reviewFile("---\ntitle: Costs {{1+1}}\n---\n\n# Costs\n\nText.\n", "plan.md");
    await saveReview(file, { action: "comment", message: "See {{sqrt(4)}} ![x](https://a.test/p.png) [here](https://a.test) <b>now</b>" });
    const { show } = await showView(file);
    const text = JSON.stringify(show);
    expect(text).not.toContain("{{");
    expect(text).not.toMatch(/[^\\]\[(?:x|here)/);
    expect(text).not.toContain("<b>");
  });
});

describe("feedback given outside the page", () => {
  test("lands in the file as the reviewer's, and shows as answered", async () => {
    await withHome(async ({ muse, write }) => {
      const file = await write("plan.mdx", plan);
      expect((await muse("record", file, "--question", "rollout", "--message", "One region")).code).toBe(0);
      const { items, readiness } = (await muse("record", file, "--message", "Name the owner", "--json")).json();
      expect(items).toMatchObject([{ text: "Name the owner", status: "open", blocks: true, owner: "agent" }]);
      expect(readiness.blockers).toEqual(["Open comment: Name the owner", "Not checked: Turning it off works"]);
      const text = await readFile(file, "utf8");
      expect(text).toContain("rollout: One region");
      expect(text.match(/by: Reviewer/g)).toHaveLength(2);
      const { show, questions } = (await muse("show-view", file)).json();
      expect(questions).toEqual([{ id: "owner", label: "Who is on call?" }]);
      expect(show.blocks.some((block: { kind: string }) => block.kind === "choices")).toBe(false);
      expect(JSON.stringify(show)).toContain("Name the owner");

      expect((await muse("record", file, "--question", "rollout", "--message", "Mars")).err).toContain("Choose one of the listed options");
      expect((await muse("record", file, "--message", "  ")).err).toContain("Usage: muse record");
      expect((await muse("record", file, "--approve", "--message", "ok")).code).toBe(1);
    });
  }, 20000);
});

test("an answer that is no longer offered is asked again", async () => {
  const file = await reviewFile(plan);
  await saveReview(file, { action: "answer", targetId: "rollout", message: "One region" });
  await writeFile(file, (await readFile(file, "utf8")).replace("One region; All", "Canary; All"));
  const { show, questions } = await showView(file);
  expect(questions[0]).toEqual({ id: "rollout", label: "Where do we start?" });
  expect(show.blocks.at(-1)).toMatchObject({ kind: "choices", questions: [{ options: ["Canary", "All regions"] }] });
});

describe("the status for the board", () => {
  const ready = "---\ntitle: T\nstatus: draft\n---\n\n# T\n\nstatus: draft\n";
  const status = async (file: string) => (await readFile(file, "utf8")).match(/^status:.*$/gm);

  test("follows the review, and the approval covers it", async () => {
    const file = await reviewFile(ready, "plan.md");
    await saveReview(file, { action: "done", message: "" });
    expect(await status(file)).toEqual(["status: review", "status: draft"]);
    const { handoff } = await saveReview(file, { action: "approve", message: "" });
    expect(await status(file)).toEqual(["status: approved", "status: draft"]);
    expect(JSON.parse(await readFile(handoff!.json, "utf8")).approvalDigest).toBe(version(await readFile(file, "utf8")));
  });

  test("is found after a byte order mark", async () => {
    const file = await reviewFile("\uFEFF" + ready, "plan.md");
    await saveReview(file, { action: "done", message: "" });
    expect(await status(file)).toEqual(["status: review", "status: draft"]);
  });

  test("leaves files alone that have no status or use their own words", async () => {
    for (const source of ["# T\n\nstatus: draft\n", "---\ntitle: T\n---\n\n# T\n", "---\nstatus: shipped\n---\n\n# T\n", "---\nstatus: draft later\n---\n\n# T\n", "---\n\nstatus: draft\n\n---\n\nBody.\n", "---\nstatus:\n  status: draft\n---\n\n# T\n"]) {
      const file = await reviewFile(source, "plan.md");
      await saveReview(file, { action: "approve", message: "" });
      expect(await readFile(file, "utf8")).toBe(source);
    }
  });
});

test("the board reads the folders the recipes write to and has a column for every status", async () => {
  const commands = join(import.meta.dir, "../plugins/Muse/commands");
  const folders = board.pulses.map(({ url }: { url: string }) => url.match(/^files:\/\/(.+)\/\*\*\/\*\.mdx$/)![1]);
  expect(await readFile(join(commands, "generate-visual-plan.md"), "utf8")).toContain(`${folders[0]}/<slug>/plan.mdx`);
  expect(await readFile(join(commands, "generate-visual-recap.md"), "utf8")).toContain(`${folders[1]}/<slug>/plan.mdx`);
  const [kanban] = board.surface.blocks;
  expect(kanban.columns.map(({ id }: { id: string }) => id)).toEqual(["draft", "review", "approved"]);
  expect(kanban.onMove).toBeUndefined();
});
