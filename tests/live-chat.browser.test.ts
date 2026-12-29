import { describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import puppeteer, { type Page } from "puppeteer";

import { chatLog } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/live-chat";
import { postReview } from "./support/live-review";
import { withHome, type Home } from "./support/muse-command";

const executablePath = await puppeteer.executablePath();
const source = "# Plan\n\nA careful launch.\n";

async function withChat(run: (page: Page, at: { home: Home; file: string; url: string }) => Promise<void>, width = 1280): Promise<void> {
  await withHome(async (home) => {
    const file = await home.write("plan.md", source);
    const { err: url } = await home.muse("open", file, "--no-open", "--no-watch");
    const browser = await puppeteer.launch({ executablePath, args: process.env.CI ? ["--no-sandbox"] : [] });
    try {
      const page = await browser.newPage();
      await page.setViewport({ width, height: 800 });
      page.setDefaultTimeout(5000);
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(String(error)));
      await page.goto(url);
      await run(page, { home, file, url });
      expect(errors).toEqual([]);
    } finally {
      await browser.close();
    }
  });
}
const messages = (page: Page) => page.$$eval("[data-chat-log] li", (nodes) => nodes.map((node) => [(node as HTMLElement).dataset.from, node.lastElementChild!.textContent]));
const count = (page: Page, n: number) => page.waitForFunction((expected) => document.querySelectorAll("[data-chat-log] li").length === expected, {}, n);
const label = (page: Page, text: string) => page.waitForFunction((expected) => document.querySelector("[data-chat-open]")!.textContent === expected, {}, text);

describe.skipIf(!process.env.CI && !existsSync(executablePath))("chat", () => {
  test("goes both ways while the page is open, and never into the file", async () => {
    await withChat(async (page, { home, file }) => {
      const waiting = home.start("watch", file, "--json", "--timeout", "10");
      await page.click("[data-chat-open]");
      await page.waitForFunction(() => document.querySelector("[data-chat-status]")!.textContent === "An agent is listening.");
      expect(await page.evaluate(() => document.activeElement?.hasAttribute("data-chat-text"))).toBe(true);
      await page.keyboard.type("Is June possible?");
      await page.keyboard.down("Control");
      await page.keyboard.press("Enter");
      await page.keyboard.up("Control");
      const { events, nextSequence } = JSON.parse(await new Response(waiting.stdout).text());
      expect(events).toEqual([{ type: "chat.message", sequence: 1, path: file, text: "Is June possible?", sentAt: expect.any(String) }]);
      expect(nextSequence).toBe(2);

      expect((await home.muse("say", file, "--message", "Yes, if QA agrees.", "--author", "Claude")).out).toBe("Sent");
      await count(page, 2);
      expect(await messages(page)).toEqual([["reader", "Is June possible?"], ["agent", "Yes, if QA agrees."]]);
      expect(await page.$eval("[data-chat-log] li:last-child .muse-chat__who", (node) => node.textContent)).toStartWith("Claude, ");
      expect(await page.$eval("[data-chat-text]", (node) => (node as HTMLTextAreaElement).value)).toBe("");
      expect(await readFile(file, "utf8")).toBe(source);

      // Feedback after chat keeps its own state.
      await page.click("[data-chat-close]");
      await page.click("[data-done]");
      expect((await home.muse("watch", file, "--json", "--timeout", "5")).json().events[0]).toMatchObject({ type: "review.completed", sequence: 2 });
      expect((await home.muse("report", file, "2", "done")).code).toBe(0);
      expect((await home.muse("report", file, "1", "done")).err).toContain("no feedback number 1");
      await page.waitForFunction(() => document.querySelector("[data-sends]")!.textContent!.includes("the agent is done"));
    });
  }, 30000);

  test("closing the drawer keeps an unsent message, and a badge counts new ones", async () => {
    await withChat(async (page, { home, file }) => {
      await page.click("[data-chat-open]");
      await page.type("[data-chat-text]", "Half a th");
      await page.keyboard.press("Escape");
      expect(await page.$eval(".muse-chat", (node) => node.matches(":popover-open"))).toBe(false);
      expect(await page.evaluate(() => document.activeElement?.hasAttribute("data-chat-open"))).toBe(true);
      await home.muse("say", file, "--message", "One");
      await home.muse("say", file, "--message", "Two");
      await label(page, "Chat (2 new)");
      await page.keyboard.press("Enter");
      await label(page, "Chat");
      expect(await page.$eval("[data-chat-text]", (node) => (node as HTMLTextAreaElement).value)).toBe("Half a th");

      const asked: string[] = [];
      page.once("dialog", (dialog) => { asked.push(dialog.type()); void dialog.dismiss(); });
      await page.evaluate(() => { location.href = "about:blank"; });
      await page.waitForFunction(() => document.querySelector(".muse-chat"));
      expect(asked).toEqual(["beforeunload"]);

      await writeFile(file, source + "\nMore.\n");
      await page.waitForFunction(() => document.querySelector("article")!.textContent!.includes("More."));
      expect(await page.$eval("[data-chat-text]", (node) => (node as HTMLTextAreaElement).value)).toBe("Half a th");
    });
  }, 30000);

  test("a page that connects again shows every message once and only new ones as new", async () => {
    await withChat(async (page, { home, file }) => {
      await home.muse("say", file, "--message", "First");
      await label(page, "Chat (1 new)");
      await page.click("[data-chat-open]");
      await page.click("[data-chat-close]");
      await page.evaluateOnNewDocument(() => {
        const Real = window.EventSource;
        window.EventSource = <typeof EventSource>class extends Real {
          constructor(address: string) {
            super(address);
            (window as any).stream = this;
          }
        };
      });
      await page.reload();
      await count(page, 1);
      await home.muse("say", file, "--message", "Second");
      await label(page, "Chat (1 new)");
      // After a lost connection the browser connects again, and the server starts with everything it has.
      await page.evaluate(async () => {
        const { value } = await (await fetch(location.pathname + "/events")).body!.getReader().read();
        const data = new TextDecoder().decode(value).slice("data: ".length);
        if (JSON.parse(data).chat.length !== 2) throw new Error("expected both messages");
        (window as any).stream.onmessage({ data });
      });
      expect(await messages(page)).toEqual([["agent", "First"], ["agent", "Second"]]);
      await label(page, "Chat (1 new)");
      await page.reload();
      await count(page, 2);
      await label(page, "Chat (1 new)");
      expect(await messages(page)).toEqual([["agent", "First"], ["agent", "Second"]]);
    });
  }, 30000);

  test("HTML in a message is text", async () => {
    await withChat(async (page, { home, file }) => {
      const text = '<img src=x onerror="document.title=\'bad\'"><b>bold</b>\nnext line';
      await home.muse("say", file, "--message", text, "--author", "<i>Eve</i>");
      await count(page, 1);
      expect(await messages(page)).toEqual([["agent", text]]);
      expect(await page.$$eval("[data-chat-log] img, [data-chat-log] b, [data-chat-log] i", (nodes) => nodes.length)).toBe(0);
      expect(await page.title()).toBe("Plan");
    });
  }, 30000);

  test("fits a phone and says when a message was not sent", async () => {
    await withChat(async (page, { home }) => {
      await page.click("[data-chat-open]");
      const box = await page.$eval(".muse-chat", (node) => node.getBoundingClientRect().toJSON());
      expect([box.left, box.right, box.bottom]).toEqual([0, 375, 800]);
      await page.click(".muse-chat .btn-primary");
      await page.waitForFunction(() => document.querySelector("[data-chat-result]")!.textContent!.includes("Write a message first"));
      await page.type("[data-chat-text]", "Hello?");
      await home.muse("stop");
      await page.click(".muse-chat .btn-primary");
      await page.waitForFunction(() => document.querySelector("[data-chat-result]")!.textContent!.startsWith("Not sent."));
      expect(await page.$eval("[data-chat-text]", (node) => (node as HTMLTextAreaElement).value)).toBe("Hello?");
    }, 375);
  }, 30000);
});

test("the chat address is protected like the page", async () => {
  await withHome(async (home) => {
    const file = await home.write("plan.md", source);
    const { err: url } = await home.muse("open", file, "--no-open", "--no-watch");
    const post = (headers: Record<string, string>, body = '{"text":"hi"}') => fetch(url + "/chat", { method: "POST", headers, body }).then(({ status }) => status);
    expect(await post({ "content-type": "application/json", origin: "https://evil.example" })).toBe(403);
    expect(await post({ "content-type": "application/json" })).toBe(403);
    expect(await post({ "content-type": "text/plain", origin: new URL(url).origin })).toBe(403);
    expect((await fetch(url + "/chat")).status).toBe(403);
    expect(await post({ "content-type": "application/json", origin: new URL(url).origin }, '{"text":5}')).toBe(400);
    expect((await home.muse("watch", file, "--json", "--timeout", "0.2")).json().events).toEqual([]);
    expect((await home.muse("say", file)).err).toContain("Usage: muse say");
    expect((await home.muse("say", await home.write("b.md", "# B\n"), "--message", "x")).err).toContain("nobody would read this");
  });
}, 20000);

test("the log keeps the newest 500 and refuses long messages", () => {
  const log = chatLog();
  for (let i = 0; i < 520; i += 1) log.add("reader", undefined, `m${i}`);
  expect([log.messages.length, log.messages[0].number, log.messages.at(-1)!.number]).toEqual([500, 21, 520]);
  expect(() => log.add("agent", "x", "a".repeat(4001))).toThrow("4000");
});
