import { randomUUID } from "node:crypto";
import { readFile, realpath } from "node:fs/promises";
import { parseArgs } from "node:util";
import type { ReviewParts } from "../../../../components/review-context";
import { planParseError } from "./mdx-loader";
import { pageFormat, refuseRetiredFiles, renderPages, resolveSource } from "./render-page";
import { eventStreams, watchFile } from "./live-file";
import { saveFeedback, version, type Feedback, type SavedFeedback } from "./document-review";

const HEADERS = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "X-Frame-Options": "DENY" };

function reply(body: string | null, status: number, type = "text/plain; charset=utf-8"): Response {
  return new Response(body, { status, headers: { ...HEADERS, "Content-Type": type } });
}

export async function openReview(args: string[]) {
  const { values, positionals } = parseArgs({ args, allowPositionals: true, options: {
    "print-url": { type: "boolean" }, "no-open": { type: "boolean" }, json: { type: "boolean" }, timeout: { type: "string" }, port: { type: "string" },
  } });
  const seconds = Number(values.timeout ?? 0);
  const port = Number(values.port ?? 0);
  if (positionals.length !== 1 || !Number.isInteger(port) || port < 0 || port > 65535 || !Number.isFinite(seconds) || seconds < 0 || seconds > 2147483) {
    throw new Error("Usage: muse open <file.md|file.mdx|folder> [--json] [--no-open] [--print-url] [--port number] [--timeout seconds]");
  }
  const file = await realpath(await resolveSource(positionals[0]));
  await refuseRetiredFiles(file);
  const format = pageFormat(file);
  let cached: { source: string; html: string; version: string; parts: ReviewParts } | undefined;
  const page = async () => {
    const source = await readFile(file, "utf8");
    if (cached?.source === source) return cached;
    const fileVersion = version(source);
    const { staticExport, parts } = await renderPages({ source, format, path: file, reviewVersion: fileVersion });
    return cached = { source, html: staticExport, version: fileVersion, parts };
  };
  await page();
  const streams = eventStreams(HEADERS);
  const state = () => page().then(
    (current) => ({ version: current.version }),
    (error: unknown) => ({ error: planParseError(error, file, 0).message }),
  );
  const path = "/review/" + randomUUID();
  const completion = Promise.withResolvers<{ type: string; sequence: number; path: string; overallComment?: string } & Omit<SavedFeedback, "readiness">>();
  let writing = false;
  let finished = false;
  const server = Bun.serve({
    hostname: "127.0.0.1", port, maxRequestBodySize: 65536,
    async fetch(request, host) {
      const authority = "127.0.0.1:" + host.port;
      const { pathname } = new URL(request.url);
      if (request.headers.get("host") !== authority || ![path, path + "/events"].includes(pathname)) return reply(null, 404);
      try {
        if (pathname !== path) {
          if (request.method !== "GET" || finished) return reply(null, 404);
          host.timeout(request, 0);
          return streams.open(await state());
        }
        // While the file does not parse, a reload keeps the last page that did.
        if (request.method === "GET") return reply((await page().catch((error) => cached ?? Promise.reject(error))).html, 200, "text/html; charset=utf-8");
        if (request.method !== "POST" || request.headers.get("origin") !== "http://" + authority ||
            request.headers.get("content-type") !== "application/json") return reply(null, 403);
        const input = await request.json() as Feedback;
        if (finished) return reply("Review ended.", 410);
        if (writing) return reply("Save in progress.", 409);
        writing = true;
        try {
          const snapshot = await saveFeedback(file, input, (await page()).parts);
          if (input.action === "done" || input.action === "approve") {
            const { readiness: _, ...review } = snapshot;
            finished = true;
            completion.resolve({
              type: "review.completed", sequence: 1, path: file, ...review, overallComment: input.message.trim() || undefined,
            });
          }
          return reply(JSON.stringify(snapshot), 200, "application/json");
        } finally {
          writing = false;
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return reply(message, message.includes("File changed") ? 409 : 400);
      }
    },
  });
  const url = "http://127.0.0.1:" + server.port + path;
  let told = JSON.stringify(await state());
  const unwatch = watchFile(file, async () => {
    const event = await state();
    const text = JSON.stringify(event);
    if (text !== told) streams.send(event);
    told = text;
  });
  const timer = seconds ? setTimeout(() => completion.reject(new Error("Review timed out")), seconds * 1000) : undefined;
  try {
    if (values["print-url"] || values["no-open"]) console.error(url);
    if (!values["no-open"]) {
      const cmd = process.platform === "darwin" ? ["open"] : process.platform === "win32" ? ["explorer.exe"] : ["xdg-open"];
      Bun.spawn([...cmd, url], { stdout: "ignore", stderr: "ignore" }).unref();
    }
    const event = await completion.promise;
    console.log(values.json ? JSON.stringify(event) : `Review completed${event.outcome ? ` (${event.outcome})` : ""}: ${file}`);
  } finally {
    clearTimeout(timer);
    unwatch();
    streams.close();
    const force = !finished;
    finished = true;
    await server.stop(force);
  }
}
