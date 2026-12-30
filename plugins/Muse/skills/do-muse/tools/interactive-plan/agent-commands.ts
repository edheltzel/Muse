import { readFile, realpath } from "node:fs/promises";
import { parseArgs } from "node:util";

import { saveFeedback, version, type Feedback } from "./document-review";
import { pageFormat, renderPages, resolveSource, type RenderedPages } from "./render-page";
import { savedAnswer } from "../../../../components/review-context";
import { readReviewData } from "./review-data";
import { listVersions, restoreVersion, saveVersion } from "./revisions";
import { questionRef } from "./show-view";

export interface ThreadChange {
  action: "reply" | "resolve";
  path: string;
  id: string;
  message?: string;
  author?: string;
}

/** The same save the page uses, so an open page shows the change. */
async function save(path: string, change: Omit<Feedback, "version"> | ((page: RenderedPages, source: string) => Omit<Feedback, "version">), author: string) {
  const file = await realpath(await resolveSource(path));
  for (let attempt = 1; ; attempt += 1) {
    const source = await readFile(file, "utf8");
    try {
      const page = await renderPages({ source, format: pageFormat(file), path: file });
      return { file, saved: await saveFeedback(file, { ...(typeof change === "function" ? change(page, source) : change), version: version(source) }, page, author) };
    } catch (error) {
      // A reviewer may save at the same moment. The change is applied again to what they saved.
      if (attempt === 5 || !(error instanceof Error && error.message.includes("File changed"))) throw error;
    }
  }
}

export async function changeThread({ action, path, id, message = "", author }: ThreadChange) {
  const { file, saved } = await save(path, { action, targetId: id, message }, author?.trim() || "Agent");
  return { path: file, item: saved.items.find((item) => item.id === id) };
}

/** `muse record`: what the reviewer said outside the page. It cannot approve; that needs the page. */
export async function recordFeedback(args: string[]): Promise<void> {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { message: { type: "string" }, question: { type: "string" }, author: { type: "string" }, json: { type: "boolean" } } });
  if (positionals.length !== 1 || !values.message?.trim()) throw new Error("Usage: muse record <file> --message <text> [--question <ref>] [--author name] [--json]");
  const message = values.message;
  const { file, saved } = await save(positionals[0], values.question === undefined
    ? { action: "comment", message }
    : ({ parts }, source) => {
      const question = parts.questions.find((item) => questionRef(item) === values.question);
      if (!question) throw new Error("This question is not in the document, or its words changed. Run muse show-view and ask again.");
      const saved = savedAnswer(readReviewData(source), question);
      if (saved !== undefined && saved !== message.trim()) throw new Error(`Someone answered this already: ${saved}. Ask the reviewer which answer counts, and let them change it on the page.`);
      return { action: "answer", targetId: question.id, message };
    }, values.author?.trim() || "Reviewer");
  console.log(values.json ? JSON.stringify({ path: file, ...saved }) : `Recorded in ${file}`);
}

/** What the file says now, read without a server. */
export async function readReview(path: string) {
  const file = await realpath(await resolveSource(path));
  const source = await readFile(file, "utf8");
  const { items, readiness } = await renderPages({ source, format: pageFormat(file), path: file });
  return { path: file, fileVersion: version(source), items, readiness };
}

/** `muse reply` and `muse resolve`. */
export async function runThreadCommand(action: "reply" | "resolve", args: string[]): Promise<void> {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { message: { type: "string" }, author: { type: "string" }, note: { type: "string" }, json: { type: "boolean" } } });
  const [path, targetId] = positionals;
  if (positionals.length !== 2 || (action === "reply") !== (values.message !== undefined) || (action === "reply" && values.note !== undefined)) {
    throw new Error(action === "reply" ? "Usage: muse reply <file> <comment id> --message <text> [--author name] [--json]" : "Usage: muse resolve <file> <comment id> [--note text] [--author name] [--json]");
  }
  const changed = await changeThread({ action, path, id: targetId, message: values.message ?? values.note, author: values.author });
  console.log(values.json ? JSON.stringify(changed) : `${action === "reply" ? "Replied to" : "Resolved"} ${targetId} in ${changed.path}`);
}

/** `muse checkpoint`, `muse versions` and `muse restore`. */
export async function runVersionCommand(action: "checkpoint" | "versions" | "restore", args: string[]): Promise<void> {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { summary: { type: "string" }, note: { type: "string" }, author: { type: "string" }, json: { type: "boolean" } } });
  const [path, number] = positionals;
  const about = values.summary !== undefined || values.note !== undefined;
  const wrong = action === "checkpoint" ? positionals.length !== 1 || !values.summary?.trim()
    : action === "versions" ? positionals.length !== 1 || about || values.author !== undefined
    : positionals.length !== 2 || !/^[1-9]\d*$/.test(number) || about;
  if (wrong) {
    throw new Error({
      checkpoint: "Usage: muse checkpoint <file> --summary <text> [--note text] [--author name] [--json]",
      versions: "Usage: muse versions <file> [--json]",
      restore: "Usage: muse restore <file> <version> [--author name] [--json]",
    }[action]);
  }
  const file = await realpath(await resolveSource(path));
  const author = values.author?.trim() || "Agent";
  const say = (value: object, text: string) => console.log(values.json ? JSON.stringify({ path: file, ...value }) : text);
  if (action === "checkpoint") {
    const saved = await saveVersion(file, await readFile(file, "utf8"), { author, summary: values.summary!.trim(), note: values.note?.trim() });
    say(saved, `Saved version ${saved.number} of ${file}`);
  } else if (action === "versions") {
    const versions = await listVersions(file);
    say({ versions }, versions.map((item) => `${item.number}  ${item.savedAt}  ${item.author}: ${item.summary}${item.note ? ` (${item.note})` : ""}`).join("\n") || "No versions yet");
  } else {
    const { saved, restored } = await restoreVersion(file, Number(number), author);
    say({ saved, restored }, `Restored version ${number} as version ${restored.number}. What was there before is version ${saved.number}.`);
  }
}
