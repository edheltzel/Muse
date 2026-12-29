import { afterEach, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";

import { version } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/document-review";
import { passage, postReview, removeReviewFiles, reviewFile, saveReview } from "./support/live-review";
import { withHome, type Home } from "./support/muse-command";

afterEach(removeReviewFiles);

async function withMcp(run: (client: Client, home: Home) => Promise<void>): Promise<void> {
  await withHome(async (home) => {
    const child = Bun.spawn([process.execPath, `${import.meta.dir}/../plugins/Muse/muse`, "mcp"], {
      env: { ...process.env, HOME: home.dir, USERPROFILE: home.dir }, cwd: home.dir, stdin: "pipe", stdout: "pipe", stderr: "pipe",
    });
    const replies = new Map<unknown, (message: any) => void>();
    const listen = (async () => {
      let rest = "";
      const decoder = new TextDecoder();
      for await (const chunk of child.stdout) {
        const lines = (rest + decoder.decode(chunk, { stream: true })).split("\n");
        rest = lines.pop()!;
        for (const line of lines) {
          const message = JSON.parse(line);
          expect(message.jsonrpc).toBe("2.0");
          replies.get(message.id)?.(message);
          replies.delete(message.id);
        }
      }
    })();
    const notify = (method: string, params: object) => { child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method, params }) + "\n"); child.stdin.flush(); };
    const raw = (line: string, id: unknown) => new Promise<any>((resolve) => {
      replies.set(id, resolve);
      child.stdin.write(line + "\n");
      child.stdin.flush();
    });
    let last = 0;
    const request = (method: string, params?: object) => raw(JSON.stringify({ jsonrpc: "2.0", id: ++last, method, params }), last);
    const call = async (name: string, args: object = {}) => {
      const { result } = await request("tools/call", { name, arguments: args });
      return result.isError ? { error: result.content[0].text } : JSON.parse(result.content[0].text);
    };
    try {
      await run({ raw, request, call, notify, lastId: () => last }, home);
      child.stdin.end();
      expect(await child.exited).toBe(0);
      await listen;
      expect(await new Response(child.stderr).text()).toBe("");
    } finally {
      child.kill();
    }
  });
}
interface Client {
  raw(line: string, id: unknown): Promise<any>;
  request(method: string, params?: object): Promise<any>;
  call(name: string, args?: object): Promise<any>;
  notify(method: string, params: object): void;
  lastId(): number;
}

test("initialize and the tool list", async () => {
  await withMcp(async ({ request }) => {
    const { version: plugin } = JSON.parse(await readFile(`${import.meta.dir}/../plugins/Muse/plugin.json`, "utf8"));
    const { result } = await request("initialize", { protocolVersion: "2025-03-26", capabilities: {}, clientInfo: { name: "test", version: "1" } });
    expect(result).toEqual({ protocolVersion: "2025-03-26", capabilities: { tools: {} }, serverInfo: { name: "muse", version: plugin } });
    expect((await request("initialize", { protocolVersion: "1999-01-01" })).result.protocolVersion).toBe("2025-06-18");
    expect((await request("ping")).result).toEqual({});
    const { tools } = (await request("tools/list")).result;
    expect(tools.map(({ name }: { name: string }) => name)).toEqual([
      "muse_open_document", "muse_get_open_documents", "muse_get_review_index", "muse_get_pending_feedback",
      "muse_watch_review_events", "muse_reply_to_comment", "muse_mark_resolved", "muse_say", "muse_report_status", "muse_render",
    ]);
    for (const { inputSchema, description } of tools) {
      expect(inputSchema).toMatchObject({ type: "object", additionalProperties: false });
      expect(description.length).toBeGreaterThan(20);
    }
  });
}, 20000);

test("a cancelled wait does not take the feedback", async () => {
  await withMcp(async ({ call, notify, lastId }) => {
    const file = await reviewFile("# Plan\n");
    const { url } = await call("muse_open_document", { documentPath: file, openBrowser: false });
    let answered = false;
    void call("muse_watch_review_events", { documentPath: file, timeoutSeconds: 30 }).then(() => { answered = true; });
    await Bun.sleep(300);
    notify("notifications/cancelled", { requestId: lastId() });
    await Bun.sleep(300);
    expect((await call("muse_get_open_documents")).documents[0].agentsWaiting).toBe(0);
    await postReview(url, { action: "done", message: "Fix it", version: version(await readFile(file, "utf8")) });
    expect((await call("muse_watch_review_events", { documentPath: file, timeoutSeconds: 5 })).events).toMatchObject([{ sequence: 1, overallComment: "Fix it" }]);
    expect(answered).toBe(false);
  });
}, 20000);

test("the whole review loop, with other calls while one waits", async () => {
  await withMcp(async ({ call }) => {
    const file = await reviewFile("# Plan\n\nA careful launch.\n");
    expect(await call("muse_get_open_documents")).toEqual({ documents: [] });
    const opened = await call("muse_open_document", { documentPath: file, openBrowser: false });
    expect(opened).toMatchObject({ nextSequence: 1, unreadFeedback: false });
    expect(await call("muse_watch_review_events", { documentPath: file, timeoutSeconds: 0.1 })).toEqual({ events: [], timedOut: true, nextSequence: 1 });

    const waiting = call("muse_watch_review_events", { documentPath: file, timeoutSeconds: 15 });
    await Bun.sleep(200);
    expect((await call("muse_get_open_documents")).documents).toEqual([
      { path: opened.path, pagesOpen: 0, agentsWaiting: 1, unreadFeedback: false, nextSequence: 1 },
    ]);
    const { items: [{ id }], text } = await saveReview(file, { action: "comment", message: "When?", place: passage("careful", "A careful launch.") });
    expect((await postReview(opened.url, { action: "done", message: "", version: version(text) })).status).toBe(200);
    const { events: [event] } = await waiting;
    expect(event).toMatchObject({ sequence: 1, outcome: "changes_requested", items: [{ id, anchor: "careful" }] });

    expect((await call("muse_get_pending_feedback", { documentPath: file })).items).toHaveLength(1);
    expect((await call("muse_reply_to_comment", { documentPath: file, commentId: id, message: "On Monday", author: "Claude" })).item.replies).toEqual([{ author: "Claude", text: "On Monday" }]);
    expect((await call("muse_mark_resolved", { documentPath: file, commentId: id })).item.status).toBe("resolved");
    expect((await call("muse_get_pending_feedback", { documentPath: file })).items).toEqual([]);
    expect(await call("muse_get_review_index", { documentPath: file })).toMatchObject({ items: [{ id, status: "resolved" }], readiness: { blockers: [] } });

    expect(await call("muse_report_status", { documentPath: file, sequence: 1, state: "done", note: "All fixed" })).toMatchObject({ sequence: 1, state: "done", note: "All fixed" });
    expect((await call("muse_report_status", { documentPath: file, sequence: 1, state: "maybe" })).error).toContain("done, stopped or failed");

    expect(await call("muse_say", { documentPath: file, message: "Done, please look" })).toMatchObject({ number: 1, from: "agent", author: "Agent", text: "Done, please look" });

    const rendered = await call("muse_render", { documentPath: file });
    expect(existsSync(rendered.staticExportPath)).toBe(true);
  });
}, 30000);

test("mistakes get an error and the server goes on", async () => {
  await withMcp(async ({ raw, request, call }) => {
    expect((await raw("{ not json", null)).error.code).toBe(-32700);
    for (const line of ["[]", "5", '{"id":1}'.replace('"id":1', '"x":1'), '{"jsonrpc":"1.0","id":9,"method":"ping"}']) expect((await raw(line, null)).error.code).toBe(-32600);
    expect((await request("nope")).error.code).toBe(-32601);
    const bad: [string, unknown, string][] = [
      ["nope", {}, "Unknown tool"], ["toString", {}, "Unknown tool"],
      ["muse_render", undefined, "documentPath is required"], ["muse_render", [], "must be an object"],
      ["muse_render", { documentPath: 5 }, "must be a string"], ["muse_render", { documentPath: "x", extra: 1 }, "Unknown argument extra"],
    ];
    for (const [name, args, message] of bad) {
      const { error } = await request("tools/call", { name, arguments: args });
      expect([error.code, error.message.includes(message)]).toEqual([-32602, true]);
    }
    const file = await reviewFile("# Plan\n");
    expect((await call("muse_render", { documentPath: "/nope.md" })).error).toContain("ENOENT");
    expect((await call("muse_render", { documentPath: await reviewFile("<Callout>\n") })).error).toContain("line 1");
    expect((await call("muse_watch_review_events", { documentPath: file })).error).toContain("No review is open");
    expect((await call("muse_watch_review_events", { documentPath: file, timeoutSeconds: -1 })).error).toContain("between 0");
    expect((await call("muse_reply_to_comment", { documentPath: file, commentId: "c9", message: "x" })).error).toContain("not a review comment");
    expect((await request("ping")).result).toEqual({});
  });
}, 30000);
