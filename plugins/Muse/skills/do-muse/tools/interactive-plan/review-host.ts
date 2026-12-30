import { access, constants } from "node:fs/promises";
import { dirname } from "node:path";

import { isReported, type Reported, type Send } from "./delivery";
import { chatLog, type ChatMessage } from "./live-chat";
import { createReview, reply, type ChatEvent, type Review, type ReviewEvent } from "./review-session";

export interface Waited {
  events: (ReviewEvent | ChatEvent)[];
  timedOut: boolean;
  /** Pass this to `muse watch --from` to get what comes next. */
  nextSequence: number;
}

export interface OpenDocument {
  path: string;
  pagesOpen: number;
  agentsWaiting: number;
  unreadFeedback: boolean;
  nextSequence: number;
}

export interface Opened {
  url: string;
  /** A browser shows the page already. */
  pageOpen: boolean;
  nextSequence: number;
  /** Finished feedback that no command has returned yet. No new page was opened. */
  unread: boolean;
}

/** Where reviews are served: this process, or the background server. */
export interface ReviewHost {
  open(file: string, cwd: string): Promise<Opened>;
  /** Without `from`, returns the first feedback that no wait has returned yet. */
  wait(file: string, from: number | undefined, ms: number, signal?: AbortSignal): Promise<Waited>;
  /** Feedback up to this number has arrived. Until then the next wait returns it again. Returns the last number that had arrived somewhere before. */
  take(file: string, sequence: number): Promise<number>;
  /** What became of feedback that was returned. */
  report(file: string, sequence: number, state: Reported, note?: string): Promise<Send>;
  /** A chat message from the agent. */
  say(file: string, text: string, author?: string): Promise<ChatMessage>;
}

interface Entry {
  review?: Review;
  events: (ReviewEvent | ChatEvent)[];
  chat: ReturnType<typeof chatLog>;
  sends: Send[];
  taken: number;
  waiting: Set<() => void>;
  /** Runs out shortly after a wait ends. A long wait is many short ones, and the page must not flicker between them. */
  lingering?: ReturnType<typeof setTimeout>;
}

const LINGER_MS = 1500;

type Control = (request: Request, pathname: string) => Promise<Response | undefined>;

/** Serves any number of reviews on one loopback port. */
export function hostReviews(port: number, control: Control = async () => undefined) {
  const entries = new Map<string, Entry>();
  let lastUse = Date.now();
  const server = Bun.serve({
    hostname: "127.0.0.1", port, maxRequestBodySize: 65536,
    async fetch(request, host) {
      if (request.headers.get("host") !== "127.0.0.1:" + host.port) return reply(null, 404);
      lastUse = Date.now();
      const { pathname } = new URL(request.url);
      const handled = await control(request, pathname);
      if (handled) return handled;
      for (const { review } of entries.values()) {
        if (review && pathname.startsWith(review.path)) return review.fetch(request, host);
      }
      return reply(null, 404);
    },
  });
  const origin = "http://127.0.0.1:" + server.port;
  return {
    server,
    /** How long nobody has used the server. Zero while a page is open or an agent waits. */
    idleMs() {
      const busy = [...entries.values()].some(({ review, waiting }) => waiting.size || review?.openPages());
      if (busy) lastUse = Date.now();
      return Date.now() - lastUse;
    },
    list(): OpenDocument[] {
      return [...entries].flatMap(([path, { review, events, taken, waiting }]) =>
        review?.live || events.length > taken
          ? [{ path, pagesOpen: review?.live ? review.openPages() : 0, agentsWaiting: waiting.size, unreadFeedback: events.length > taken, nextSequence: events.length + 1 }]
          : []);
    },
    async open(file: string, cwd: string): Promise<Opened> {
      // A server that was started inside a sandbox stays inside it, whoever uses it later.
      await Promise.all([access(file, constants.W_OK), access(dirname(file), constants.W_OK)]).catch(() => {
        throw new Error(`Muse cannot write to ${dirname(file)}, so comments could not be saved. If you can write there yourself, the server was started in a sandbox: run muse stop, then open the document again.`);
      });
      const entry = entries.get(file) ?? { events: [], chat: chatLog(), sends: [], taken: 0, waiting: new Set() };
      entries.set(file, entry);
      const unread = entry.events.length > entry.taken;
      if (!unread && !entry.review?.live) {
        const review = await createReview(file, cwd, {
          send(event) {
            const sequence = entry.events.length + 1;
            entry.events.push({ ...event, sequence });
            entry.sends.push({ sequence, sentAt: new Date().toISOString(), outcome: event.outcome, state: "waiting" });
            entry.review?.showAgent();
            for (const wake of entry.waiting) wake();
          },
          say(text) {
            const message = entry.chat.add("reader", undefined, text);
            entry.events.push({ type: "chat.message", sequence: entry.events.length + 1, path: file, text: message.text, sentAt: message.at });
            entry.review?.showMessage(message);
            for (const wake of entry.waiting) wake();
            return message;
          },
          messages: () => entry.chat.messages,
          agent: () => ({ listening: entry.waiting.size > 0 || entry.lingering !== undefined, sends: entry.sends }),
        });
        // Two opens at the same time must end up on one page.
        if (entry.review?.live) review.close();
        else entry.review = review;
      }
      return { url: origin + entry.review!.path, nextSequence: entry.events.length + 1, unread, pageOpen: entry.review!.openPages() > 0 };
    },
    async wait(file: string, from: number | undefined, ms: number, signal?: AbortSignal) {
      const entry = entries.get(file);
      if (!entry) throw new Error(`No review is open for ${file}. Start one with muse open.`);
      const pending = () => entry.events.slice(Math.max(0, (from ?? entry.taken + 1) - 1));
      if (!pending().length && ms > 0) {
        await new Promise<void>((resolve) => {
          const wake = () => {
            clearTimeout(timer);
            clearTimeout(entry.lingering);
            entry.waiting.delete(wake);
            entry.lingering = setTimeout(() => {
              entry.lingering = undefined;
              if (!entry.waiting.size) entry.review?.showAgent();
            }, LINGER_MS);
            resolve();
          };
          const timer = setTimeout(wake, ms);
          const heard = entry.waiting.size > 0 || entry.lingering !== undefined;
          entry.waiting.add(wake);
          if (!heard) entry.review?.showAgent();
          signal?.addEventListener("abort", wake);
        });
      }
      const events = signal?.aborted ? [] : pending();
      return { events, timedOut: !events.length, nextSequence: entry.events.length + 1 };
    },
    async take(file: string, sequence: number) {
      const entry = entries.get(file);
      if (!entry) return 0;
      const before = entry.taken;
      entry.taken = Math.max(entry.taken, Math.min(sequence, entry.events.length));
      for (const send of entry.sends) if (send.sequence <= sequence && send.state === "waiting") send.state = "taken";
      entry.review?.showAgent();
      return before;
    },
    async report(file: string, sequence: number, state: Reported, note?: string) {
      const entry = entries.get(file);
      const send = entry?.sends.find((candidate) => candidate.sequence === sequence);
      if (!entry || !send) throw new Error(`There is no feedback number ${sequence} for ${file}.`);
      if (!isReported(state)) throw new Error("The state must be done, stopped or failed.");
      send.state = state;
      send.note = note?.trim() || undefined;
      entry.review?.showAgent();
      return send;
    },
    async say(file: string, text: string, author?: string) {
      const entry = entries.get(file);
      if (!entry) throw new Error(`No review is open for ${file}, so nobody would read this.`);
      const message = entry.chat.add("agent", author, text);
      entry.review?.showMessage(message);
      return message;
    },
    async close(force: boolean) {
      for (const { lingering } of entries.values()) clearTimeout(lingering);
      for (const { review } of entries.values()) review?.close();
      await server.stop(force);
    },
  };
}

export type LocalHost = ReturnType<typeof hostReviews>;
