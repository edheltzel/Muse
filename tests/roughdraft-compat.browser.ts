import assert from "node:assert/strict";
import { cp, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import puppeteer from "puppeteer";
import { writeFile } from "node:fs/promises";
import { appendRoughdraftDocumentComment } from "../plugins/Muse/vendor/rfm/src/index";
import { changeThread } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/agent-commands";
import { appendMuseReply } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/review-write";

const root = join(import.meta.dir, "..");
const cli = join(root, "node_modules", ".bin", "roughdraft");
const golden = join(root, "tests", "fixtures", "review", "golden-muse-written.md");

const home = await mkdtemp(join(tmpdir(), "muse-roughdraft-"));
const file = join(home, "golden.md");
await cp(golden, file);
const env = { ...process.env, HOME: home, ROUGHDRAFT_NO_UPDATE_CHECK: "1" };

async function roughdraft(args: string[]): Promise<string> {
  const child = Bun.spawn([cli, ...args], { env, stdout: "pipe", stderr: "pipe", cwd: home });
  const [out, err] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ]);
  await child.exited;
  return out + err;
}

let browser: Awaited<ReturnType<typeof puppeteer.launch>> | undefined;
try {
  const output = await roughdraft(["open", file, "--print-url", "--no-watch"]);
  const url = output
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith("http"))
    .at(-1);
  assert.ok(url, "roughdraft open printed no URL: " + output);

  const args = (process.env.AGENT_BROWSER_ARGS ?? "").split(",").filter(Boolean);
  browser = await puppeteer.launch({ headless: true, args: process.env.CI ? args : [] });
  const page = await browser.newPage();
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(String(error)));
  await page.setViewport({ width: 1700, height: 1000 });
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-testid=comment-thread-c2]", { timeout: 30000 });
  await page.waitForSelector("[data-testid=suggestion-thread-s1]", { timeout: 30000 });

  const anchors = await page.$$eval(".comment-anchor", (nodes) =>
    nodes
      .flatMap((node) => JSON.parse(node.getAttribute("data-comment-ids") ?? "[]") as string[])
      .sort(),
  );
  assert.deepEqual(anchors, ["c1", "c2", "c3"]);

  const rail =
    (await page.$eval("[data-testid=document-review-rail]", (node) => node.textContent)) ?? "";
  for (const text of [
    'Replace: "three" with "four"',
    "Is five enough for bank holidays?",
    "Add an SCA re-authentication step.",
  ]) {
    assert.ok(rail.includes(text), "Roughdraft rail is missing: " + text);
  }
  assert.deepEqual(pageErrors, []);

  const replyText = "Seven days covers long weekends";
  const pageText = (await page.evaluate(() => document.body.textContent)) ?? "";
  assert.ok(pageText.includes(replyText), "Roughdraft does not show reply c3");
  await page.waitForSelector("[data-testid=comment-rail-c3]", { timeout: 30000 });

  const docFile = join(home, "doc.md");
  await writeFile(
    docFile,
    appendMuseReply(
      appendRoughdraftDocumentComment("Text\n", {
        message: "doc note",
        author: "ed",
        at: "2026-04-28T12:00:00Z",
      }),
      {
        parentId: "c1",
        id: "c2",
        message: "doc reply visible",
        author: "AI",
        at: "2026-04-28T12:01:00Z",
      },
    ),
  );
  const docOutput = await roughdraft(["open", docFile, "--print-url", "--no-watch"]);
  const docUrl = docOutput
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith("http"))
    .at(-1);
  assert.ok(docUrl, "no URL for the document-comment file");
  await page.goto(docUrl, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => document.body.textContent?.includes("doc reply visible"), {
    timeout: 30000,
  });

  const askFile = join(home, "question.md");
  await writeFile(askFile, 'We launch in {==August==}{>>Why August?<<}{id="c1" by="Ann" at="2026-04-28T12:00:00Z"}.\n\n---\nmuse:\n  c1:\n    intent: question\n');
  await changeThread({ action: "reply", path: askFile, id: "c1", message: "The contract ends in July.", author: "Claude" });
  await changeThread({ action: "resolve", path: askFile, id: "c1", message: "Answered.", author: "Claude" });
  const askUrl = (await roughdraft(["open", askFile, "--print-url", "--no-watch"])).split("\n").map((line) => line.trim()).filter((line) => line.startsWith("http")).at(-1);
  assert.ok(askUrl, "no URL for the file with an agent reply");
  // Roughdraft sometimes shows nothing when one tab opens a third document.
  const askPage = await browser.newPage();
  await askPage.goto(askUrl, { waitUntil: "domcontentloaded" });
  await askPage.waitForFunction(() => document.body.textContent?.includes("We launch in") && document.body.textContent.includes("The contract ends in July."), { timeout: 30000 });

  const after = await readFile(file, "utf8");
  assert.equal(after, await readFile(golden, "utf8"), "Roughdraft rewrote the golden file on open");
  console.log(
    "roughdraft-compat: Roughdraft 0.1.10 shows c1, c2, c3 (reply) and s1 from the Muse-written golden file",
  );
} finally {
  await browser?.close();
  await roughdraft(["stop"]);
  await rm(home, { recursive: true, force: true });
}
