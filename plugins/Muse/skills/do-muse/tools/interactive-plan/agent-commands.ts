import { readFile, realpath } from "node:fs/promises";
import { parseArgs } from "node:util";

import { saveFeedback, version } from "./document-review";
import { pageFormat, renderPages, resolveSource } from "./render-page";

/** `muse reply` and `muse resolve`: the same save the page uses, so an open page shows the change. */
export async function changeThread(action: "reply" | "resolve", args: string[]): Promise<void> {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { message: { type: "string" }, author: { type: "string" }, json: { type: "boolean" } } });
  const [path, targetId] = positionals;
  if (positionals.length !== 2 || (action === "reply") !== (values.message !== undefined)) {
    throw new Error(action === "reply" ? "Usage: muse reply <file> <comment id> --message <text> [--author name] [--json]" : "Usage: muse resolve <file> <comment id> [--json]");
  }
  const file = await realpath(await resolveSource(path));
  for (let attempt = 1; ; attempt += 1) {
    const source = await readFile(file, "utf8");
    try {
      const page = await renderPages({ source, format: pageFormat(file), path: file });
      const { items } = await saveFeedback(file, { action, targetId, message: values.message ?? "", version: version(source) }, page, values.author?.trim() || "Agent");
      const item = items.find(({ id }) => id === targetId);
      console.log(values.json ? JSON.stringify({ path: file, item }) : `${action === "reply" ? "Replied to" : "Resolved"} ${targetId} in ${file}`);
      return;
    } catch (error) {
      // A reviewer may save at the same moment. The change is applied again to what they saved.
      if (attempt === 5 || !(error instanceof Error && error.message.includes("File changed"))) throw error;
    }
  }
}
