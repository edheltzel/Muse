import { realpath } from "node:fs/promises";
import { parseArgs } from "node:util";

import { pageFormat, refuseRetiredFiles, resolveSource } from "./render-page";
import { isReported } from "./delivery";
import { hostReviews, type ReviewHost, type Waited } from "./review-host";
import { findServer, remoteHost, startServer } from "./server-lifecycle";

const MAX_SECONDS = 2147483;

export async function resolveDocument(path: string): Promise<string> {
  const file = await realpath(await resolveSource(path));
  await refuseRetiredFiles(file);
  pageFormat(file);
  return file;
}

function readSeconds(value: string | undefined): number {
  const seconds = Number(value ?? 0);
  if (!Number.isFinite(seconds) || seconds < 0 || seconds > MAX_SECONDS) throw new Error(`--timeout takes seconds, up to ${MAX_SECONDS}.`);
  return (seconds || MAX_SECONDS) * 1000;
}

function readCount(name: string, value: string | undefined, max: number): number | undefined {
  if (value === undefined) return undefined;
  const count = Number(value);
  if (!/^\d+$/.test(value) || count > max) throw new Error(`${name === "sequence" ? "The sequence" : "--" + name} takes a whole number up to ${max}.`);
  return count;
}

function report(file: string, waited: Waited, json: boolean, stillOpen: boolean): void {
  if (waited.timedOut) process.exitCode = 1;
  if (json) console.log(JSON.stringify(waited));
  else if (waited.timedOut) console.error(stillOpen ? `No feedback yet. The page stays open. Continue with: muse watch ${JSON.stringify(file)}` : "Review timed out.");
  else for (const event of waited.events) {
    if (event.type === "chat.message") console.log(`Message from the reviewer: ${event.text}`);
    else console.log(`Review completed${event.outcome ? ` (${event.outcome})` : ""}: ${file}`);
  }
}

export function openBrowser(url: string): void {
  const cmd = process.platform === "darwin" ? ["open"] : process.platform === "win32" ? ["explorer.exe"] : ["xdg-open"];
  Bun.spawn([...cmd, url], { stdout: "ignore", stderr: "ignore" }).unref();
}

/**
 * Waits, and confirms what arrived. A wait that is cut off before that loses nothing.
 * When two agents wait, the one that confirms first has the feedback, and the other one waits on.
 */
async function receive(host: ReviewHost, file: string, from: number | undefined, ms: number, signal?: AbortSignal): Promise<Waited> {
  const end = Date.now() + ms;
  for (;;) {
    const waited = await host.wait(file, from, Math.max(0, end - Date.now()), signal);
    signal?.throwIfAborted();
    const last = waited.events.at(-1);
    if (!last) return waited;
    const before = await host.take(file, last.sequence);
    if (from !== undefined) return waited;
    const events = waited.events.filter(({ sequence }) => sequence > before);
    if (events.length) return { ...waited, events };
  }
}

export async function openReview(args: string[]): Promise<void> {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: {
    "print-url": { type: "boolean" }, "no-open": { type: "boolean" }, "no-watch": { type: "boolean" }, json: { type: "boolean" }, timeout: { type: "string" }, port: { type: "string" },
  } });
  if (positionals.length !== 1) {
    throw new Error("Usage: muse open <file.md|file.mdx|folder> [--json] [--no-open] [--print-url] [--no-watch] [--timeout seconds] [--port number]");
  }
  const ms = readSeconds(values.timeout);
  const port = readCount("port", values.port, 65535);
  if (port !== undefined && values["no-watch"]) throw new Error("--port serves the page from this command, so it cannot be used with --no-watch.");
  const file = await resolveDocument(positionals[0]);
  // A fixed port means a server of its own, which ends with this command.
  const own = port === undefined ? undefined : hostReviews(port);
  const host = own ?? remoteHost((await startServer()).record);
  let ended = false;
  try {
    const { url, nextSequence, unread, pageOpen } = await host.open(file, process.cwd());
    if (unread) {
      if (!values.json) console.error("This is feedback from the last review. Run muse open again for a new one.");
    } else if (values["print-url"] || values["no-open"]) console.error(url);
    if (!unread && !pageOpen && !values["no-open"]) openBrowser(url);
    if (values["no-watch"] && !unread) {
      console.log(values.json ? JSON.stringify({ path: file, nextSequence }) : `Opened ${file}`);
      return;
    }
    const waited = await receive(host, file, undefined, ms);
    ended = !waited.timedOut;
    report(file, waited, Boolean(values.json), !own);
  } finally {
    // The page still needs the answer to its last request.
    await own?.close(!ended);
  }
}

export async function waitForReview(file: string, from: number | undefined, ms: number, signal?: AbortSignal): Promise<Waited> {
  const found = await findServer();
  if (found.state !== "running") throw new Error(`No review is open for ${file}. Start one with muse open.`);
  return receive(remoteHost(found.record), file, from, ms, signal);
}

export async function watchReview(args: string[]): Promise<void> {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { json: { type: "boolean" }, timeout: { type: "string" }, from: { type: "string" } } });
  if (positionals.length !== 1) throw new Error("Usage: muse watch <file.md|file.mdx|folder> [--json] [--timeout seconds] [--from sequence]");
  const ms = readSeconds(values.timeout);
  const from = readCount("from", values.from, Number.MAX_SAFE_INTEGER);
  const file = await resolveDocument(positionals[0]);
  report(file, await waitForReview(file, from, ms), Boolean(values.json), true);
}

/** `muse report`: what became of feedback the agent took. The page shows it. */
export async function reportDelivery(args: string[]): Promise<void> {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { note: { type: "string" }, json: { type: "boolean" } } });
  const [path, number, state] = positionals;
  if (positionals.length !== 3 || !isReported(state)) throw new Error("Usage: muse report <file> <sequence> <done|stopped|failed> [--note text] [--json]");
  const sequence = readCount("sequence", number, Number.MAX_SAFE_INTEGER)!;
  const file = await resolveDocument(path);
  const found = await findServer();
  if (found.state !== "running") throw new Error(`No review is open for ${file}, so nobody would see this.`);
  const send = await remoteHost(found.record).report(file, sequence, state, values.note);
  console.log(values.json ? JSON.stringify({ path: file, ...send }) : `Feedback ${sequence} on ${file}: ${state}`);
}

/** `muse say`: a chat message from the agent to the open page. */
export async function sayInChat(args: string[]): Promise<void> {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: { message: { type: "string" }, author: { type: "string" }, json: { type: "boolean" } } });
  if (positionals.length !== 1 || values.message === undefined) throw new Error("Usage: muse say <file> --message <text> [--author name] [--json]");
  const file = await resolveDocument(positionals[0]);
  const found = await findServer();
  if (found.state !== "running") throw new Error(`No review is open for ${file}, so nobody would read this.`);
  const message = await remoteHost(found.record).say(file, values.message, values.author);
  console.log(values.json ? JSON.stringify({ path: file, ...message }) : "Sent");
}
