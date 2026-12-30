import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

import { saveFeedback, version, type Feedback, type ReviewedPage, type SavedFeedback } from "./document-review";
import { eventStreams, watchFile } from "./live-file";
import { planParseError } from "./mdx-loader";
import { pageFormat, renderPages } from "./render-page";

const HEADERS = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "X-Frame-Options": "DENY" };

export function reply(body: string | null, status: number, type = "text/plain; charset=utf-8"): Response {
  return new Response(body, { status, headers: { ...HEADERS, "Content-Type": type } });
}

export interface ReviewEvent extends Omit<SavedFeedback, "readiness"> {
  type: "review.completed";
  sequence: number;
  path: string;
  overallComment?: string;
}

export interface Review {
  /** Secret address of the page on its server. */
  path: string;
  readonly live: boolean;
  openPages(): number;
  fetch(request: Request, host: Bun.Server<undefined>): Promise<Response>;
  close(): void;
}

/** One document under review, from opening the page until Done Reviewing or Approve. */
export async function createReview(file: string, cwd: string, finish: (event: Omit<ReviewEvent, "sequence">) => void): Promise<Review> {
  const format = pageFormat(file);
  let cached: ({ source: string; html: string; version: string } & ReviewedPage) | undefined;
  const page = async () => {
    const source = await readFile(file, "utf8");
    if (cached?.source === source) return cached;
    const fileVersion = version(source);
    const { staticExport, parts, content } = await renderPages({ source, format, path: file, reviewVersion: fileVersion, design: { cwd } });
    return cached = { source, html: staticExport, version: fileVersion, parts, content };
  };
  await page();
  const streams = eventStreams(HEADERS);
  const state = () => page().then(
    (current) => ({ version: current.version }),
    (error: unknown) => ({ error: planParseError(error, file, 0).message }),
  );
  const path = "/review/" + randomUUID();
  let writing = false;
  let finished = false;
  let told = JSON.stringify(await state());
  const unwatch = watchFile(file, async () => {
    const event = await state();
    const text = JSON.stringify(event);
    if (text !== told) streams.send(event);
    told = text;
  });
  const close = () => {
    finished = true;
    unwatch();
    streams.close();
  };
  return {
    path,
    get live() { return !finished; },
    openPages: streams.count,
    close,
    async fetch(request, host) {
      const { pathname } = new URL(request.url);
      if (pathname !== path && pathname !== path + "/events") return reply(null, 404);
      try {
        if (finished) return reply("This review has ended. Ask for the document to be opened again.", 410);
        if (pathname !== path) {
          if (request.method !== "GET") return reply(null, 404);
          host.timeout(request, 0);
          return streams.open(await state());
        }
        // While the file does not parse, a reload keeps the last page that did.
        if (request.method === "GET") return reply((await page().catch((error) => cached ?? Promise.reject(error))).html, 200, "text/html; charset=utf-8");
        if (request.method !== "POST" || request.headers.get("origin") !== "http://" + request.headers.get("host") ||
            request.headers.get("content-type") !== "application/json") return reply(null, 403);
        const input = await request.json() as Feedback;
        if (writing) return reply("Save in progress.", 409);
        writing = true;
        try {
          const snapshot = await saveFeedback(file, input, await page());
          if (input.action === "done" || input.action === "approve") {
            const { readiness: _, ...review } = snapshot;
            close();
            finish({ type: "review.completed", path: file, ...review, overallComment: input.message.trim() || undefined });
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
  };
}
