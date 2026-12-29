import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

import { feedbackPrompt, type AgentState } from "./delivery";
import { saveFeedback, version, type Feedback, type ReviewedPage, type SavedFeedback } from "./document-review";
import { eventStreams, watchFile } from "./live-file";
import type { ChatMessage } from "./live-chat";
import { planParseError } from "./mdx-loader";
import { diffVersions } from "./revision-diff";
import { listVersions, readVersion } from "./revisions";
import { pageFormat, renderPages } from "./render-page";
import type { ReviewItem } from "./review-readiness";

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
  /** False once the document is approved or the page was closed. */
  readonly live: boolean;
  openPages(): number;
  /** Tells the page what the agent is doing. */
  showAgent(): void;
  showMessage(message: ChatMessage): void;
  fetch(request: Request, host: Bun.Server<undefined>): Promise<Response>;
  close(): void;
}

/** The reader wrote something in the chat. It reaches the agent the same way as feedback. */
export interface ChatEvent {
  type: "chat.message";
  sequence: number;
  path: string;
  text: string;
  sentAt: string;
}

export interface ReviewHooks {
  /** Takes a message from the reader. Throws when it cannot be sent. */
  say(text: unknown): ChatMessage;
  messages(): ChatMessage[];
  send(event: Omit<ReviewEvent, "sequence">): void;
  agent(): Omit<AgentState, "approved">;
}

/** One document under review, over any number of rounds, until it is approved. */
export async function createReview(file: string, cwd: string, { send, agent, say, messages }: ReviewHooks): Promise<Review> {
  const format = pageFormat(file);
  let cached: ({ source: string; html: string; version: string; items: ReviewItem[] } & ReviewedPage) | undefined;
  const page = async () => {
    const source = await readFile(file, "utf8");
    if (cached?.source === source) return cached;
    const fileVersion = version(source);
    const { staticExport, parts, content, items } = await renderPages({ source, format, path: file, reviewVersion: fileVersion, design: { cwd } });
    return cached = { source, html: staticExport, version: fileVersion, parts, content, items };
  };
  await page();
  const streams = eventStreams(HEADERS);
  const state = () => page().then(
    (current) => ({ version: current.version }),
    (error: unknown) => ({ error: planParseError(error, file, 0).message }),
  );
  /** A saved version by its number, or the file as it is. */
  const textOf = async (which: string | null) => (which === "now" ? (await page()).source : (await readVersion(file, Number(which))).text);
  const read: Record<string, (query: URLSearchParams) => Promise<Response>> = {
    "/prompt": async () => reply(feedbackPrompt(file, (await page()).items), 200),
    "/versions": async () => reply(JSON.stringify(await listVersions(file)), 200, "application/json"),
    "/compare": async (query) => reply(JSON.stringify(diffVersions(await textOf(query.get("from")), await textOf(query.get("to")), format)), 200, "application/json"),
    "/version": async (query) => reply((await renderPages({ source: await textOf(query.get("number")), format, path: file, design: { cwd } })).staticExport, 200, "text/html; charset=utf-8"),
  };
  const path = "/review/" + randomUUID();
  let writing = false;
  /** Version of the text that was approved. The review is open again as soon as the file has another one. */
  let approved: string | undefined;
  let closed = false;
  const agentState = (): AgentState => ({ ...agent(), approved: approved !== undefined });
  let told = JSON.stringify(await state());
  const unwatch = watchFile(file, async () => {
    const event = await state();
    if (approved !== undefined && !("version" in event && event.version === approved)) {
      approved = undefined;
      streams.send({ agent: agentState() });
    }
    const text = JSON.stringify(event);
    if (text !== told) streams.send(event);
    told = text;
  });
  const close = () => {
    closed = true;
    unwatch();
    streams.close();
  };
  return {
    path,
    get live() { return approved === undefined && !closed; },
    showMessage: (message) => streams.send({ chat: [message] }),
    showAgent: () => streams.send({ agent: agentState() }),
    openPages: streams.count,
    close,
    async fetch(request, host) {
      const { pathname, searchParams } = new URL(request.url);
      const route = pathname.slice(path.length);
      if (!pathname.startsWith(path) || !(["", "/events", "/chat"].includes(route) || Object.hasOwn(read, route))) return reply(null, 404);
      try {
        if (route && route !== "/chat") {
          if (request.method !== "GET") return reply(null, 404);
          if (Object.hasOwn(read, route)) return await read[route](searchParams);
          host.timeout(request, 0);
          return streams.open({ ...(await state()), agent: agentState(), chat: messages() });
        }
        // While the file does not parse, a reload keeps the last page that did.
        if (request.method === "GET" && !route) return reply((await page().catch((error) => cached ?? Promise.reject(error))).html, 200, "text/html; charset=utf-8");
        if (request.method !== "POST" || request.headers.get("origin") !== "http://" + request.headers.get("host") ||
            request.headers.get("content-type") !== "application/json") return reply(null, 403);
        if (route) return reply(JSON.stringify(say(((await request.json()) as { text?: unknown }).text)), 200, "application/json");
        const input = await request.json() as Feedback;
        if (approved !== undefined || closed) return reply("This review has ended. Ask for the document to be opened again.", 410);
        if (writing) return reply("Save in progress.", 409);
        writing = true;
        try {
          const snapshot = await saveFeedback(file, input, await page());
          if (input.action === "done" || input.action === "approve") {
            const { readiness: _, ...review } = snapshot;
            if (input.action === "approve") approved = snapshot.fileVersion;
            send({ type: "review.completed", path: file, ...review, overallComment: input.message.trim() || undefined });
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
