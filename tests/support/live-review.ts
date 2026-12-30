import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";

import { saveFeedback, version, type Feedback } from "../../plugins/Muse/skills/do-muse/tools/interactive-plan/document-review";
import { openReview } from "../../plugins/Muse/skills/do-muse/tools/interactive-plan/open-review";
import { renderPages } from "../../plugins/Muse/skills/do-muse/tools/interactive-plan/render-page";

const dirs: string[] = [];

/** A passage the way the page describes it. The block is the whole text of its paragraph. */
export function passage(quote: string, block = quote, nth = 0) {
  const start = block.indexOf(quote);
  return { block, nth, start, end: start + quote.length };
}

export async function reviewFile(source: string, name = "plan.mdx"): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "muse-review-"));
  dirs.push(dir);
  const file = join(dir, name);
  await writeFile(file, source);
  return file;
}

export async function removeReviewFiles(): Promise<void> {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
}

/** Save one piece of feedback the way the page does, without a server. */
export async function saveReview(file: string, input: Omit<Feedback, "version">) {
  const source = await readFile(file, "utf8");
  const page = await renderPages({ source, format: extname(file) === ".md" ? "md" : "mdx", path: file });
  const saved = await saveFeedback(file, { ...input, version: version(source) }, page);
  return { ...saved, text: await readFile(file, "utf8") };
}

export function postReview(url: string, body: object): Promise<Response> {
  return fetch(url, { method: "POST", headers: { "Content-Type": "application/json", origin: new URL(url).origin }, body: JSON.stringify(body) });
}

/** Run `muse open` in process. Ends the review if the callback did not, and returns the printed event. */
export async function withLiveReview(file: string, run: (url: string) => Promise<void>): Promise<Record<string, any>> {
  const { error, log } = console;
  const address = Promise.withResolvers<string>();
  let output = "";
  console.error = (line: string) => address.resolve(line);
  console.log = (line: string) => { output = line; };
  const review = openReview([file, "--no-open", "--json", "--port", "0", "--timeout", "20"]);
  try {
    const url = await Promise.race([address.promise, review.then(() => "")]);
    try {
      await run(url);
    } finally {
      // Closing a page can save what was typed in it at this very moment, and then the version is an old one.
      for (let status = 409, i = 0; status === 409 && i < 40; i += 1) {
        if (i) await Bun.sleep(50);
        const text = await readFile(file, "utf8");
        status = await postReview(url, { action: "done", message: "", version: version(text) }).then((response) => response.status, () => 0);
      }
    }
    await review;
  } finally {
    Object.assign(console, { error, log });
  }
  return JSON.parse(output).events[0];
}
