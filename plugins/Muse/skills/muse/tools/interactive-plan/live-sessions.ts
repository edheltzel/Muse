// Live transport state for a served plan: the agent's long-poll wait
// (/api/wait), the browser's SSE stream (/api/events), and per-session
// presence. One session per served plan dir, keyed by its canonical realpath
// (the same identity server.ts already computes as `planDir` in servePlan).
// This module owns no on-disk state; it only tracks in-memory HTTP requests
// parked against `plan-events.ts`'s bundle-mutation notifications.

import type { ChatMessage } from "./schema";
import { readReviewSnapshot } from "./state-store";
import { subscribePlanMutations } from "./plan-events";

const MAX_PARKED_WAITERS = 64;

export type Presence = "listening" | "working" | "waiting";

export type SessionEvent =
  | { type: "presence"; presence: Presence }
  | { type: "review-update"; generation: string }
  | { type: "agent-reply"; [key: string]: unknown };

interface LiveSession {
  parkedCount: number;
  presence: Presence;
  clients: Set<(event: SessionEvent) => void>;
  // Callbacks that force-settle a parked /api/wait or close an /api/events
  // stream. Invoked on server shutdown so nothing is left hanging.
  releasers: Set<() => void>;
}

const sessions = new Map<string, LiveSession>();

function sessionFor(planDir: string): LiveSession {
  let session = sessions.get(planDir);
  if (!session) {
    session = { parkedCount: 0, presence: "waiting", clients: new Set(), releasers: new Set() };
    sessions.set(planDir, session);
  }
  return session;
}

function broadcast(session: LiveSession, event: SessionEvent): void {
  for (const client of [...session.clients]) client(event);
}

function setPresence(session: LiveSession, presence: Presence): void {
  if (session.presence === presence) return;
  session.presence = presence;
  broadcast(session, { type: "presence", presence });
}

/**
 * Parks until the review store's generation advances past `since`, or
 * resolves immediately if it already has. Throws a 503 Response, matching
 * this codebase's route-dispatch error convention, once 64 waiters are
 * already parked for this session.
 */
export async function parkForNextGeneration(
  planDir: string,
  since: string,
  signal: AbortSignal,
): Promise<{ generation: string }> {
  const session = sessionFor(planDir);
  const snapshot = await readReviewSnapshot(planDir);
  if (snapshot.generation !== since) return { generation: snapshot.generation };
  if (signal.aborted) return { generation: since };
  if (session.parkedCount >= MAX_PARKED_WAITERS) {
    throw new Response("Too many parked wait requests", { status: 503 });
  }

  session.parkedCount += 1;
  setPresence(session, "listening");

  return new Promise((resolve, reject) => {
    let settled = false;
    const settle = (result: { generation: string }, delivered: boolean, error?: unknown) => {
      if (settled) return;
      settled = true;
      unsubscribe();
      signal.removeEventListener("abort", onAbort);
      session.releasers.delete(release);
      session.parkedCount -= 1;
      if (delivered && session.parkedCount === 0) setPresence(session, "working");
      if (error !== undefined) reject(error as Error);
      else resolve(result);
    };
    const checkForNewGeneration = () => {
      readReviewSnapshot(planDir)
        .then((latest) => {
          if (latest.generation !== since) settle({ generation: latest.generation }, true);
        })
        .catch((error) => settle({ generation: since }, false, error));
    };
    const onAbort = () => settle({ generation: since }, false);
    const release = () => settle({ generation: since }, false);
    const unsubscribe = subscribePlanMutations(planDir, checkForNewGeneration);
    signal.addEventListener("abort", onAbort, { once: true });
    session.releasers.add(release);
  });
}

/**
 * Subscribes a listener to this session's presence, agent-reply, and
 * review-update events. Immediately replays the current presence so a new
 * subscriber (e.g. a freshly opened SSE stream) starts synchronized. Returns
 * an unsubscribe function.
 */
export function subscribeSessionEvents(planDir: string, listener: (event: SessionEvent) => void): () => void {
  const session = sessionFor(planDir);
  session.clients.add(listener);
  listener({ type: "presence", presence: session.presence });
  const unsubscribeMutations = subscribePlanMutations(planDir, () => {
    void readReviewSnapshot(planDir)
      .then((snapshot) => listener({ type: "review-update", generation: snapshot.generation }))
      .catch(() => undefined);
  });
  return () => {
    session.clients.delete(listener);
    unsubscribeMutations();
  };
}

/** A Server-Sent-Events stream for this session's live events. */
export function createSessionEventStream(planDir: string, signal: AbortSignal): ReadableStream<Uint8Array> {
  const session = sessionFor(planDir);
  return new ReadableStream({
    start(controller) {
      const encoder = new TextEncoder();
      const send = (event: SessionEvent) => {
        try {
          controller.enqueue(encoder.encode(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`));
        } catch {
          // Controller already closed; close() below will unsubscribe.
        }
      };
      let closed = false;
      const unsubscribe = subscribeSessionEvents(planDir, send);
      // Comment-only keepalive so intermediaries and the client don't treat
      // the long-lived connection as idle/dead.
      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(": keepalive\n\n"));
        } catch {
          // Controller already closed; close() below will unsubscribe.
        }
      }, 15000);
      const close = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        unsubscribe();
        session.releasers.delete(close);
        try {
          controller.close();
        } catch {
          // Already closed.
        }
      };
      signal.addEventListener("abort", close, { once: true });
      session.releasers.add(close);
    },
    cancel() {
      // The abort listener above (shared with the server-shutdown release
      // path) performs the actual unsubscribe/close; nothing further to do.
    },
  });
}

/** Broadcasts a just-persisted agent chat message to this session's SSE clients (the `agent-reply` producer). */
export function publishAgentReply(planDir: string, message: ChatMessage): void {
  broadcast(sessionFor(planDir), { type: "agent-reply", ...message });
}

/** Force-settles every parked wait and closes every SSE stream for a plan dir, e.g. on server shutdown. */
export function releaseSession(planDir: string): void {
  const session = sessions.get(planDir);
  if (!session) return;
  for (const release of [...session.releasers]) release();
  sessions.delete(planDir);
}
