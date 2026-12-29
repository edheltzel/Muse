import { readFile, realpath } from "node:fs/promises";
import { parseArgs } from "node:util";

import { saveFeedback, version } from "./document-review";
import { pageFormat, renderPages, resolveSource } from "./render-page";

export interface ThreadChange {
  action: "reply" | "resolve";
  path: string;
  id: string;
  message?: string;
  author?: string;
}

/** The same save the page uses, so an open page shows the change. */
export async function changeThread({ action, path, id, message = "", author }: ThreadChange) {
  const file = await realpath(await resolveSource(path));
  for (let attempt = 1; ; attempt += 1) {
    const source = await readFile(file, "utf8");
    try {
      const page = await renderPages({ source, format: pageFormat(file), path: file });
      const { items } = await saveFeedback(file, { action, targetId: id, message, version: version(source) }, page, author?.trim() || "Agent");
      return { path: file, item: items.find((item) => item.id === id) };
    } catch (error) {
      // A reviewer may save at the same moment. The change is applied again to what they saved.
      if (attempt === 5 || !(error instanceof Error && error.message.includes("File changed"))) throw error;
    }
  }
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
