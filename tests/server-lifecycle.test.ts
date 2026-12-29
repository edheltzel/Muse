import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { chmod, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

import { version } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/document-review";
import { postReview } from "./support/live-review";
import { withHome, type Home } from "./support/muse-command";

const alive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
const until = async (done: () => boolean | Promise<boolean>, ms = 5000) => {
  const end = Date.now() + ms;
  while (!(await done())) {
    if (Date.now() > end) throw new Error("waited too long");
    await Bun.sleep(25);
  }
};
const finish = async (url: string, file: string, message = "Looks fine") =>
  expect((await postReview(url, { action: "done", message, version: version(await readFile(file, "utf8")) })).status).toBe(200);
const fakeRecord = async ({ record }: Home, value: object | string) => {
  await mkdir(dirname(record), { recursive: true });
  await writeFile(record, typeof value === "string" ? value : JSON.stringify(value));
};

describe("background server", () => {
  test("starts once, reports itself, and stops", async () => {
    await withHome(async ({ muse, record }) => {
      expect((await muse("status", "--json")).json()).toEqual({ running: false, stateFile: record });
      const both = await Promise.all([muse("start", "--json"), muse("start", "--json")]);
      const [first, second] = both.map((result) => result.json());
      expect(first.pid).toBe(second.pid);
      expect([first.reused, second.reused].sort()).toEqual([false, true]);
      expect((await stat(record)).mode & 0o777).toBe(0o600);
      const { key } = JSON.parse(await readFile(record, "utf8"));
      for (const result of [...both, await muse("status", "--json"), await muse("status"), await muse("doctor")]) expect(result.out + result.err).not.toContain(key);
      expect((await muse("status", "--json")).json()).toMatchObject({ running: true, pid: first.pid, port: first.port });

      expect((await muse("stop", "--json")).json()).toMatchObject({ stopped: true, pid: first.pid });
      await until(() => !alive(first.pid));
      expect(existsSync(record)).toBe(false);
      expect((await muse("stop", "--json")).json()).toMatchObject({ stopped: false });
    });
  }, 30000);

  test("a program that took over the port learns no key and is not believed", async () => {
    await withHome(async (home) => {
      const heard: string[] = [];
      const other = Bun.serve({ hostname: "127.0.0.1", port: 0, async fetch(request) {
        heard.push(JSON.stringify([...request.headers]) + await request.text());
        return new Response(request.url.endsWith("/hello") ? "0".repeat(64) : "{}");
      } });
      try {
        await fakeRecord(home, { pid: 1, port: other.port, startedAt: new Date().toISOString(), key: "secret-key" });
        expect((await home.muse("status", "--json")).json().running).toBe(false);
        expect((await home.muse("start", "--json")).json()).toMatchObject({ reused: false });
        expect(heard.length).toBeGreaterThan(0);
        expect(heard.join()).not.toContain("secret-key");
      } finally {
        await other.stop(true);
      }
    });
  }, 20000);

  test("feedback counts as read only when it arrived", async () => {
    await withHome(async ({ muse, record, write }) => {
      const file = await write("plan.md", "# Plan\n");
      const { err } = await muse("open", file, "--no-watch", "--no-open");
      await finish(err, file);
      const { port, key } = JSON.parse(await readFile(record, "utf8"));
      // A client that dies after the server answered: it never confirms.
      const lost = await fetch(`http://127.0.0.1:${port}/control/wait`, { method: "POST", headers: { authorization: `Bearer ${key}` }, body: JSON.stringify({ file, ms: 1000 }) });
      expect(((await lost.json()) as { events: unknown[] }).events).toHaveLength(1);
      expect((await muse("watch", file, "--json", "--timeout", "5")).json().events).toHaveLength(1);
      expect((await muse("watch", file, "--json", "--timeout", "0.2")).json()).toMatchObject({ events: [], timedOut: true });
    });
  }, 20000);

  test("two agents that wait get each piece of feedback once", async () => {
    await withHome(async ({ muse, write }) => {
      const file = await write("plan.md", "# Plan\n");
      const url = (await muse("open", file, "--no-watch", "--no-open")).err;
      const waits = [1, 2].map(() => muse("watch", file, "--json", "--timeout", "4"));
      await Bun.sleep(700);
      await finish(url, file);
      const results = (await Promise.all(waits)).map((result) => result.json());
      expect(results.map(({ events }) => events.length).sort()).toEqual([0, 1]);
      expect(results.map(({ timedOut }) => timedOut).sort()).toEqual([false, true]);
      // A look back by number still works.
      expect((await muse("watch", file, "--json", "--from", "1", "--timeout", "2")).json().events).toHaveLength(1);
    });
  }, 20000);

  test("a server of another version is named, not used", async () => {
    await withHome(async (home) => {
      const { muse, record, write } = home;
      const file = await write("plan.md", "# Plan\n");
      await muse("start");
      await writeFile(record, JSON.stringify({ ...JSON.parse(await readFile(record, "utf8")), version: "0.0.1" }));
      const opened = await muse("open", file, "--no-watch", "--no-open");
      expect([opened.code, opened.err]).toEqual([1, expect.stringContaining("is version 0.0.1")]);
      expect((await muse("stop", "--json")).json().stopped).toBe(true);
      expect((await muse("open", file, "--no-watch", "--no-open")).code).toBe(0);
    });
  }, 20000);

  test("a stale record never ends another process, and is replaced", async () => {
    await withHome(async (home) => {
      const { muse } = home;
      const bystander = Bun.spawn(["sleep", "30"]);
      const other = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response("not Muse", { status: 404 }) });
      try {
        const startedAt = new Date().toISOString();
        for (const port of [other.port!, 1]) {
          await fakeRecord(home, { pid: bystander.pid, port, startedAt, key: "old" });
          expect((await muse("status", "--json")).json().running).toBe(false);
          expect((await muse("stop", "--json")).json().stopped).toBe(false);
          expect([alive(bystander.pid), existsSync(home.record)]).toEqual([true, false]);
        }
        for (const record of [{ pid: bystander.pid, port: other.port, startedAt, key: "old" }, "not json", { pid: "x" }]) {
          await fakeRecord(home, record);
          const started = (await muse("start", "--json")).json();
          expect(started.reused).toBe(false);
          expect((await muse("stop", "--json")).json().stopped).toBe(true);
        }
        expect(alive(bystander.pid)).toBe(true);
      } finally {
        bystander.kill();
        await other.stop(true);
      }
    });
  }, 40000);

  test("a server that does not answer is left alone", async () => {
    await withHome(async (home) => {
      const silent = Bun.serve({ hostname: "127.0.0.1", port: 0, idleTimeout: 60, fetch: () => new Promise<Response>(() => {}) });
      try {
        await fakeRecord(home, { pid: process.pid, port: silent.port, startedAt: "", key: "k" });
        const stopped = await home.muse("stop");
        expect([stopped.code, stopped.err.includes("left alone")]).toEqual([1, true]);
        const doctor = await home.muse("doctor", "--json");
        expect(doctor.code).toBe(1);
        expect(doctor.json().checks.find(({ name }: { name: string }) => name === "server").ok).toBe(false);
      } finally {
        await silent.stop(true);
      }
    });
  }, 30000);

  test("ends when idle, but not while a page is open or an agent waits", async () => {
    await withHome(async ({ muse, start, write }) => {
      const file = await write("plan.md", "# Plan\n");
      const opened = await muse("open", file, "--no-open", "--no-watch", "--json");
      expect(opened.json()).toEqual({ path: file, nextSequence: 1 });
      expect(opened.out).not.toContain("127.0.0.1");
      const url = opened.err;
      const { pid } = (await muse("status", "--json")).json();
      const page = new AbortController();
      const stream = await fetch(url + "/events", { signal: page.signal });
      await Bun.sleep(1500);
      expect(alive(pid)).toBe(true);
      const agent = start("watch", file, "--json", "--timeout", "3");
      await Bun.sleep(1000);
      await stream.body!.cancel().catch(() => undefined);
      page.abort();
      await Bun.sleep(1200);
      expect(alive(pid)).toBe(true);
      expect(await agent.exited).toBe(1);
      await until(() => !alive(pid));
      expect((await muse("status", "--json")).json().running).toBe(false);
    }, { MUSE_IDLE_MS: "800" });
  }, 30000);

  test("says so when a sandbox or a read-only folder is in the way", async () => {
    await withHome(async ({ dir, muse, write }) => {
      const file = await write("a.md", "# A\n");
      await mkdir(`${dir}/.muse`);
      await chmod(`${dir}/.muse`, 0o500);
      const blocked = await muse("open", file, "--no-open");
      expect([blocked.code, blocked.err.startsWith("A sandbox blocks the Muse server.")]).toEqual([1, true]);
      await chmod(`${dir}/.muse`, 0o700);
      await mkdir(`${dir}/locked`);
      const locked = await write("locked/b.md", "# B\n");
      await chmod(`${dir}/locked`, 0o500);
      const refused = await muse("open", locked, "--no-open");
      await chmod(`${dir}/locked`, 0o700);
      expect([refused.code, refused.err.includes("comments could not be saved")]).toEqual([1, true]);
      expect((await muse("open", file, "--no-open", "--no-watch")).code).toBe(0);
    });
  }, 30000);

  test("only the command line can control it", async () => {
    await withHome(async ({ muse, record }) => {
      await muse("start");
      const { port, key } = JSON.parse(await readFile(record, "utf8"));
      const call = (headers: Record<string, string>, method = "POST") =>
        fetch(`http://127.0.0.1:${port}/control/stop`, { method, headers, ...(method === "POST" ? { body: "{}" } : {}) }).then(({ status }) => status);
      const authorization = "Bearer " + key;
      expect(await call({})).toBe(403);
      expect(await call({ authorization: "Bearer wrong" })).toBe(403);
      expect(await call({ authorization, origin: `http://127.0.0.1:${port}` })).toBe(403);
      expect(await call({ authorization }, "GET")).toBe(403);
      expect(await call({ authorization, host: "evil.example" })).toBe(404);
      expect((await muse("status", "--json")).json().running).toBe(true);
    });
  }, 30000);
});

describe("waiting for feedback", () => {
  test("a wait that timed out can be continued, and nothing is read twice", async () => {
    await withHome(async ({ muse, start, write }) => {
      const file = await write("notes.md", "# Notes\n");
      const first = await muse("open", file, "--no-open", "--json", "--timeout", "0.3");
      expect([first.code, first.json()]).toEqual([1, { events: [], timedOut: true, nextSequence: 1 }]);
      const url = first.err;
      const waiting = start("watch", file, "--json", "--from", "1", "--timeout", "15");
      await Bun.sleep(300);
      await finish(url, file);
      const [out, code] = await Promise.all([new Response(waiting.stdout).text(), waiting.exited]);
      expect(code).toBe(0);
      const seen = JSON.parse(out);
      expect(seen).toMatchObject({ timedOut: false, nextSequence: 2 });
      expect(seen.events[0]).toMatchObject({ type: "review.completed", sequence: 1, path: file, overallComment: "Looks fine" });
      expect((await muse("watch", file, "--json", "--timeout", "0.2")).json()).toEqual({ events: [], timedOut: true, nextSequence: 2 });
      expect((await muse("watch", file, "--json", "--from", "1", "--timeout", "0.2")).json().events).toHaveLength(1);
      expect((await fetch(url)).status).toBe(200);
      expect((await muse("open", file, "--no-open", "--no-watch")).err).toBe(url);
      await muse("resolve", file, seen.events[0].items[0].id);
      const text = await readFile(file, "utf8");
      expect((await postReview(url, { action: "approve", message: "", version: version(text) })).status).toBe(200);
      expect((await postReview(url, { action: "comment", message: "Late", version: version(await readFile(file, "utf8")) })).status).toBe(410);
      expect((await muse("watch", file, "--json", "--timeout", "2")).json().events[0]).toMatchObject({ sequence: 2, outcome: "approved" });
      expect((await muse("open", file, "--no-open", "--no-watch")).err).not.toBe(url);
    });
  }, 30000);

  test("feedback sent while no agent waited comes back from the next open", async () => {
    await withHome(async ({ muse, write }) => {
      const file = await write("notes.md", "# Notes\n");
      const { err: url } = await muse("open", file, "--no-open", "--no-watch");
      await finish(url, file, "Too long");
      const next = await muse("open", file, "--no-open", "--json", "--timeout", "5");
      expect(next.json().events[0]).toMatchObject({ sequence: 1, overallComment: "Too long" });
      expect(next.err).toBe("");
      const again = await muse("open", file, "--no-open", "--no-watch");
      expect(again.err).toBe(url);
    });
  }, 30000);

  test("two documents share a server and keep their own feedback", async () => {
    await withHome(async ({ muse, write }) => {
      const files = [await write("a.md", "# A\n"), await write("b.md", "# B\n")];
      const urls: string[] = [];
      for (const file of files) urls.push((await muse("open", file, "--no-open", "--no-watch")).err);
      expect(new URL(urls[0]).port).toBe(new URL(urls[1]).port);
      expect((await muse("open", files[0], "--no-open", "--no-watch")).err).toBe(urls[0]);
      await finish(urls[1], files[1], "B only");
      expect((await muse("watch", files[0], "--json", "--timeout", "0.2")).json().timedOut).toBe(true);
      expect((await muse("watch", files[1], "--json", "--timeout", "2")).json().events[0].overallComment).toBe("B only");
    });
  }, 30000);

  test("says what is wrong", async () => {
    await withHome(async ({ muse, write }) => {
      const file = await write("a.md", "# A\n");
      const cases: [string[], string][] = [
        [["watch", file], "Start one with muse open"],
        [["open", file, "--port", "x"], "--port takes a whole number"],
        [["open", file, "--timeout", "-1"], "--timeout"],
        [["open", file, "--port", "0", "--no-watch"], "--port serves"],
        [["watch", file, "--from", "1.5"], "--from"],
        [["open", await write("bad.mdx", "<Callout>\n"), "--no-open"], "bad.mdx line 1"],
        [["nope"], "Usage:"],
        [["start", "--nope"], "Usage:"],
      ];
      for (const [args, message] of cases) {
        const result = await muse(...args);
        expect([args[0], result.code, result.err.includes(message)]).toEqual([args[0], 1, true]);
        expect(result.err).not.toContain("    at ");
      }
    });
  }, 30000);

  test("a removed folder does not take the server down", async () => {
    await withHome(async ({ dir, muse, write }) => {
      await mkdir(`${dir}/sub`);
      const file = await write("sub/a.md", "# A\n");
      await muse("open", file, "--no-open", "--no-watch");
      const { pid } = (await muse("status", "--json")).json();
      await Bun.$`rm -r ${dir}/sub`.quiet();
      await Bun.sleep(2500);
      expect((await muse("status", "--json")).json()).toMatchObject({ running: true, pid });
    });
  }, 30000);
});

test("doctor reports each check", async () => {
  await withHome(async ({ muse }) => {
    const { checks } = (await muse("doctor", "--json")).json();
    expect(checks.map(({ name }: { name: string }) => name)).toEqual(["bun", "runtime", "state", "server", "browser"]);
    expect(checks.filter(({ name }: { name: string }) => name !== "browser").every(({ ok }: { ok: boolean }) => ok)).toBe(true);
  });
}, 20000);
