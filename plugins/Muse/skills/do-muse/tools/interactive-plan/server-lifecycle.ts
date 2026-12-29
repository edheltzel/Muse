import { spawn } from "node:child_process";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { mkdir, open, readFile, rename, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

import type { Reported } from "./delivery";
import { acquirePlanLock } from "./plan-lock";
import { isPlainObject } from "./review-layer";
import { hostReviews, type LocalHost, type OpenDocument, type ReviewHost, type Waited } from "./review-host";
import { reply } from "./review-session";
import { VERSION } from "./shipped";

/** The usual port. What a browser remembers, such as seen sections, belongs to an address, so it should not change. */
const PORT = 7376;
const IDLE_MS = 30 * 60_000;
/** One request waits this long at most, so no layer in between can time it out. */
const POLL_MS = 20_000;

/** What `~/.muse/server.json` holds. Only the server that wrote it knows `key`. */
interface ServerRecord {
  pid: number;
  port: number;
  startedAt: string;
  key: string;
  /** Version of Muse that runs there. */
  version?: string;
}

export const stateDir = () => join(homedir(), ".muse");
export const stateFile = () => join(stateDir(), "server.json");

async function readRecord(): Promise<ServerRecord | undefined> {
  try {
    const value: unknown = JSON.parse(await readFile(stateFile(), "utf8"));
    if (isPlainObject(value) && typeof value.pid === "number" && Number.isInteger(value.port) && typeof value.key === "string" && typeof value.startedAt === "string") {
      return value as unknown as ServerRecord;
    }
  } catch {
    // Missing or damaged: the same as no server.
  }
  return undefined;
}

const proofOf = (key: string, nonce: string) => createHmac("sha256", key).update(nonce).digest();

/** Only the server that wrote the record can prove that it knows the key. The key itself is not sent. */
async function isOurs({ port, key }: ServerRecord, ms: number): Promise<boolean> {
  const nonce = randomUUID();
  const response = await fetch(`http://127.0.0.1:${port}/control/hello`, { method: "POST", signal: AbortSignal.timeout(ms), redirect: "error", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nonce }) });
  const proof = Buffer.from((await response.text()).slice(0, 64), "hex");
  const wanted = proofOf(key, nonce);
  return response.ok && proof.length === wanted.length && timingSafeEqual(proof, wanted);
}

async function control(record: ServerRecord, action: string, body: object = {}, signal?: AbortSignal): Promise<unknown> {
  const late = AbortSignal.timeout(POLL_MS + 10_000);
  const response = await fetch(`http://127.0.0.1:${record.port}/control/${action}`, {
    method: "POST", signal: signal ? AbortSignal.any([signal, late]) : late, redirect: "error",
    headers: { authorization: "Bearer " + record.key, "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(text || `The Muse server answered ${response.status}.`);
  return JSON.parse(text);
}

export type Found = { state: "running" | "silent"; record: ServerRecord } | { state: "none" | "stale" };

/**
 * The server in the record, if it is really there. Another program may have its
 * process id or its port by now, so only a server that knows the key counts.
 */
export async function findServer(): Promise<Found> {
  const record = await readRecord();
  if (!record) return { state: "none" };
  try {
    return await isOurs(record, 3000) ? { state: "running", record } : { state: "stale" };
  } catch (error) {
    return error instanceof DOMException && error.name === "TimeoutError" ? { state: "silent", record } : { state: "stale" };
  }
}

const describe = ({ pid, port, startedAt }: ServerRecord) => ({ running: true, url: "http://127.0.0.1:" + port, port, pid, startedAt, stateFile: stateFile() });

export async function serverStatus() {
  const found = await findServer();
  if (found.state === "silent") return { ...describe(found.record), running: false, problem: "The server does not answer." };
  return found.state === "running" ? describe(found.record) : { running: false, stateFile: stateFile() };
}

const SANDBOX = `A sandbox blocks the Muse server. Run this command outside the sandbox, or allow network access and writing to ${stateDir()}.`;

export async function startServer() {
  const running = await findServer();
  if (running.state === "running") return { ...describe(running.record), reused: true, record: running.record };
  const lock = await mkdir(stateDir(), { recursive: true, mode: 0o700 }).then(() => acquirePlanLock(stateDir())).catch((error) => {
    throw ["EPERM", "EACCES", "EROFS"].includes(error.code) ? new Error(SANDBOX) : error;
  });
  try {
    const found = await findServer();
    if (found.state === "running") return { ...describe(found.record), reused: true, record: found.record };
    await rm(stateFile(), { force: true });
    const log = await open(join(stateDir(), "server.log"), "w", 0o600);
    // runtime.mjs is next to this file in a checkout, and is this file in an installed plugin.
    const child = spawn(process.execPath, [join(import.meta.dir, "runtime.mjs"), "__serve"], { cwd: stateDir(), detached: true, stdio: ["ignore", log.fd, log.fd], windowsHide: true });
    let ended = false;
    child.on("exit", () => { ended = true; });
    child.on("error", () => { ended = true; });
    child.unref();
    await log.close();
    for (let i = 0; i < 200 && !ended; i += 1) {
      const next = await findServer();
      if (next.state === "running") return { ...describe(next.record), reused: false, record: next.record };
      await Bun.sleep(50);
    }
    const reason = (await readFile(join(stateDir(), "server.log"), "utf8")).trim();
    throw new Error(/EPERM|EACCES/.test(reason) ? SANDBOX : "The Muse server did not start. " + reason);
  } finally {
    await lock.release();
  }
}

/** Asks the server to end itself. Nothing here ever signals a process id. */
export async function stopServer() {
  const found = await findServer();
  if (found.state === "silent") throw new Error(`The Muse server (process ${found.record.pid}) does not answer, so it was left alone.`);
  if (found.state !== "running") {
    await rm(stateFile(), { force: true });
    return { stopped: false, running: false, stateFile: stateFile() };
  }
  const { pid, url } = describe(found.record);
  await control(found.record, "stop");
  for (let i = 0; i < 100 && (await readRecord())?.key === found.record.key; i += 1) await Bun.sleep(50);
  return { stopped: true, pid, url, stateFile: stateFile() };
}

export function remoteHost(record: ServerRecord): ReviewHost {
  if (record.version !== VERSION) {
    throw new Error(`The Muse server that runs is version ${record.version ?? "unknown"} and this is ${VERSION}. Run muse stop, then try again. Comments are in the files; chat messages and feedback nobody has read are lost.`);
  }
  return {
    open: (file, cwd) => control(record, "open", { file, cwd }) as ReturnType<ReviewHost["open"]>,
    say: (file, text, author) => control(record, "say", { file, text, author }) as ReturnType<ReviewHost["say"]>,
    report: (file, sequence, state, note) => control(record, "report", { file, sequence, state, note }) as ReturnType<ReviewHost["report"]>,
    take: (file, sequence) => control(record, "take", { file, sequence }) as Promise<number>,
    async wait(file, from, ms, signal) {
      const end = Date.now() + ms;
      for (;;) {
        const left = end - Date.now();
        const waited = await control(record, "wait", { file, from, ms: Math.max(0, Math.min(left, POLL_MS)) }, signal).catch((error: Error) => {
          signal?.throwIfAborted();
          throw error.message.startsWith("No review") ? error : new Error("The Muse server stopped. Comments are in the file. Run muse open again to continue.");
        }) as Waited;
        if (waited.events.length || left <= POLL_MS) return waited;
      }
    },
  };
}

export async function openDocuments(): Promise<OpenDocument[]> {
  const found = await findServer();
  return found.state === "running" ? await control(found.record, "list") as OpenDocument[] : [];
}

/** The background process behind `muse start`. */
export async function runServer(): Promise<void> {
  const key = randomUUID() + randomUUID();
  const idleMs = Number(process.env.MUSE_IDLE_MS) || IDLE_MS;
  const stop = async () => {
    clearInterval(timer);
    if ((await readRecord())?.key === key) await rm(stateFile(), { force: true });
    await host.close(true);
    process.exit(0);
  };
  const serve = (port: number) => hostReviews(port, async (request, pathname) => {
    if (!pathname.startsWith("/control/")) return undefined;
    // Pages send an Origin. Only the command line may control the server.
    if (request.method !== "POST" || request.headers.has("origin")) return reply(null, 403);
    if (pathname === "/control/hello") {
      const { nonce } = await request.json().catch(() => ({})) as { nonce?: unknown };
      return typeof nonce === "string" ? reply(proofOf(key, nonce).toString("hex"), 200) : reply(null, 400);
    }
    if (request.headers.get("authorization") !== "Bearer " + key) return reply(null, 403);
    const json = (value: object) => reply(JSON.stringify(value), 200, "application/json");
    try {
      const body = await request.json() as { file: string; cwd: string; from?: number; ms: number; sequence: number; state: Reported; note?: string; text: string; author?: string };
      switch (pathname.slice("/control/".length)) {
        case "list": return json(host.list());
        case "open": return json(await host.open(body.file, body.cwd));
        case "wait":
          host.server.timeout(request, 0);
          return json(await host.wait(body.file, body.from, body.ms, request.signal));
        case "take": return reply(String(await host.take(body.file, body.sequence)), 200, "application/json");
        case "say": return json(await host.say(body.file, body.text, body.author));
        case "report": return json(await host.report(body.file, body.sequence, body.state, body.note));
        case "stop":
          setTimeout(stop, 20);
          return json({});
        default: return reply(null, 404);
      }
    } catch (error) {
      return reply(error instanceof Error ? error.message : String(error), 400);
    }
  });
  let host: LocalHost;
  try {
    host = serve(PORT);
  } catch {
    host = serve(0);
  }
  const timer = setInterval(() => { if (host.idleMs() >= idleMs) void stop(); }, Math.min(30_000, idleMs / 4));
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
  const record: ServerRecord = { pid: process.pid, port: host.server.port!, startedAt: new Date().toISOString(), key, version: VERSION };
  const temp = stateFile() + "." + process.pid;
  await writeFile(temp, JSON.stringify(record, null, 2) + "\n", { mode: 0o600 });
  await rename(temp, stateFile());
}
