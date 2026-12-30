import { expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import puppeteer from "puppeteer";
import { extractRoughdraftReviewIndex } from "../plugins/Muse/vendor/rfm/src/index";

const executablePath = await puppeteer.executablePath();
const runtime = join(import.meta.dir, "../plugins/Muse/muse");
for (const ext of ["md", "mdx"]) {
  test.skipIf(!process.env.CI && !existsSync(executablePath))("open ." + ext + " waits for saved feedback on an arbitrary path", async () => {
    const dir = await mkdtemp(join(tmpdir(), "muse-open-"));
    const file = join(dir, "Meeting notes." + ext);
    const env = { ...process.env, HOME: dir, USERPROFILE: dir };
    const source = "# Decision\n\nA careful launch.\n" + (ext === "mdx" ? '\n<Callout tone="note" title="Plan">Read twice.</Callout>\n' : "");
    await writeFile(file, source);
    const child = Bun.spawn([process.execPath, runtime, "open", file, "--no-open", "--print-url", "--json", "--timeout", "15", ...(ext === "md" ? [] : ["--port", "0"])], { stdout: "pipe", stderr: "pipe", env });
    try {
      const reader = child.stderr.getReader();
      let log = "";
      while (!log.includes("\n")) {
        const chunk = await reader.read();
        if (chunk.done) break;
        log += new TextDecoder().decode(chunk.value);
      }
      const url = log.trim().split("\n")[0];
      expect(url).toStartWith("http://127.0.0.1:");
      expect((await fetch(new URL("/", url))).status).toBe(404);
      expect((await fetch(url, { method: "POST", body: "{}" })).status).toBe(403);
      const browser = await puppeteer.launch({ executablePath, args: process.env.CI ? ["--no-sandbox"] : [] });
      try {
        const page = await browser.newPage();
        page.setDefaultTimeout(4000);
        const errors: string[] = [];
        page.on("pageerror", e => errors.push(String(e)));
        await page.goto(url);
        await writeFile(file, source + "\nAdditional note.\n");
        await page.waitForFunction(() => document.querySelector("article")?.textContent?.includes("Additional note."));
        await page.evaluate(() => getSelection()!.selectAllChildren(document.querySelector("article p")!));
        await page.waitForFunction(() => document.querySelector("[data-quote]")?.textContent === "A careful launch.");
        await page.click("[data-passage-suggest]");
        await page.$eval("[data-passage-message]", (field) => (field as HTMLTextAreaElement).select());
        await page.type("[data-passage-message]", "A phased launch.");
        await page.click("[data-passage-comment]");
        await page.waitForSelector("[data-review-summary]");
        expect(child.exitCode).toBeNull();
        const thread = "[data-review-summary]";
        await page.type(thread + " textarea", "Good suggestion");
        await page.click(thread + " [data-reply]");
        await page.waitForFunction(() => document.querySelector("[data-review-summary] [data-review-kind=reply]"));
        await page.click(thread + " [data-resolve]");
        await page.waitForFunction(() => !document.querySelector("[data-review-summary] [data-resolve]"));
        await page.evaluate(() => getSelection()!.selectAllChildren(document.querySelector("article h1")!));
        await page.waitForFunction(() => document.querySelector("[data-quote]")?.textContent === "Decision");
        await page.type("[data-passage-message]", "Who decides?");
        await page.click("[data-passage-comment]");
        await page.waitForFunction(() => document.querySelectorAll("[data-review-summary]").length === 2);
        expect(await page.$$eval("[data-review-summary]", items => items.length)).toBe(2);
        await page.type("[data-overall]", "Check timing");
        await page.click("[data-done]");
        expect(await child.exited).toBe(0);
        const { events: [event], timedOut, nextSequence } = JSON.parse(await new Response(child.stdout).text());
        expect([timedOut, nextSequence]).toEqual([false, 2]);
        expect(event.type).toBe("review.completed");
        expect(event.summary.suggestions).toBe(1);
        expect(event.summary.replies).toBe(1);
        expect(event.summary.comments).toBe(2);
        expect(event.overallComment).toBe("Check timing");
        const index = extractRoughdraftReviewIndex(await readFile(file, "utf8"));
        expect(index.items.map(item => item.text)).toContain("Check timing");
        expect(index.items.find(item => item.kind === "suggestion")?.status).toBe("resolved");
        expect(index.items.some(item => item.replacementText === "A phased launch.")).toBe(true);
        expect(errors).toEqual([]);
      } finally {
        await browser.close();
      }
    } finally {
      if (child.exitCode === null) child.kill();
      await child.exited;
      await Bun.spawn([process.execPath, runtime, "stop"], { env, stdout: "ignore" }).exited;
      await rm(dir, { recursive: true, force: true });
    }
  }, 25000);
}
