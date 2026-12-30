import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import puppeteer, { type Browser, type Page } from "puppeteer";

import { renderPages } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/render-page";
import { readSources } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/source-preview";
import { removeReviewFiles, reviewFile, withLiveReview } from "./support/live-review";

const executablePath = await puppeteer.executablePath();
const hasBrowser = Boolean(process.env.CI) || existsSync(executablePath);
afterEach(removeReviewFiles);

let root: string;
let doc: string;
beforeAll(async () => {
  root = await realpath(await mkdtemp(join(tmpdir(), "muse-sources-")));
  const write = async (path: string, text: string | Uint8Array) => {
    await mkdir(join(root, path, ".."), { recursive: true });
    await writeFile(join(root, path), text);
  };
  await write("src/a b.ts", 'export const a = "<b>&amp;</b>";\n'.repeat(3) + "// line four\n");
  await write("src/c.ts", "export const c = 1;\n");
  await write("src/big.txt", "x".repeat(200 * 1024 + 1));
  await write("src/full.txt", "y".repeat(200 * 1024));
  await write("src/picture.png", new Uint8Array([137, 80, 0, 1]));
  await write(".gitignore", ".env\nignored.txt\n");
  await write(".env", "TOKEN=secret-one");
  await write("config/.env.production", "TOKEN=secret-two");
  await write("config/.env.example", "TOKEN=");
  await write("ignored.txt", "secret-three");
  await symlink("/etc/hosts", join(root, "src/link.ts"));
  await symlink(join(root, "src"), join(root, "linked"));
  const git = (...args: string[]) => Bun.spawnSync(["git", "-C", root, "-c", "user.name=t", "-c", "user.email=t@t", ...args]);
  git("init", "-q");
  git("add", "-A");
  git("add", "-f", "config/.env.production");
  await write("untracked.txt", "secret-four");
  await write("docs/plan.mdx", "");
  doc = join(root, "docs/plan.mdx");
});
afterAll(() => rm(root, { recursive: true, force: true }));

describe("source files", () => {
  const found = async (links: string[], paths: string[] = []) => (await readSources(doc, { links, paths })).map(({ path }) => path);

  test("tracked files are found by link, listing and tree", async () => {
    expect(await readSources(doc, { links: ["../src/a%20b.ts#L2", "../src/a%20b.ts"], paths: ["src/a b.ts", "src/c.ts"] })).toEqual([
      { path: "src/a b.ts", names: ["../src/a%20b.ts", "src/a b.ts"], text: await readFile(join(root, "src/a b.ts"), "utf8") },
      { path: "src/c.ts", names: ["src/c.ts"], text: "export const c = 1;\n" },
    ]);
    expect(await found([], ["src/full.txt", "config/.env.example"])).toEqual(["config/.env.example", "src/full.txt"]);
  });

  const refused: [string, string[], string[]][] = [
    ["outside the repository", ["../../../../etc/hosts", "/etc/hosts", "file:///etc/hosts", "../%2e%2e/%2e%2e/etc/hosts"], ["../outside.txt", "/etc/hosts"]],
    ["a link, or a file behind one", ["../src/link.ts"], ["src/link.ts", "linked/c.ts"]],
    ["ignored and untracked", ["../.env"], [".env", "ignored.txt", "untracked.txt"]],
    ["secrets, even when tracked", [], ["config/.env.production"]],
    ["too large, binary, a folder, missing, a pattern", [], ["src/big.txt", "src/picture.png", "src", "nope.ts", "src/*.ts", ":(glob)**"]],
    ["broken addresses", ["%zz", "?", "https://example.com/src/c.ts"], [""]],
  ];
  for (const [name, links, paths] of refused) test(`refused: ${name}`, async () => expect(await found(links, paths)).toEqual([]));

  test("outside a repository nothing is read", async () => {
    const file = await reviewFile("x", "plan.md");
    await writeFile(join(file, "../a.ts"), "x");
    expect(await readSources(file, { links: ["a.ts"], paths: ["a.ts"] })).toEqual([]);
  });

  test("a page holds only the files it names, as text", async () => {
    const source = "# P\n\nSee [a](../src/a%20b.ts), [env](../.env) and [hosts](/etc/hosts).\n";
    const { staticExport } = await renderPages({ source, format: "mdx", path: doc });
    expect(staticExport).toContain('data-source="src/a b.ts"');
    expect(staticExport).toContain("&lt;b&gt;&amp;amp;&lt;/b&gt;");
    expect(staticExport).not.toContain("secret-");
    expect(staticExport).not.toContain("localhost");
    expect((await renderPages({ source: "# P\n", format: "mdx", path: doc })).staticExport).not.toContain("<aside");
  });
});

describe.skipIf(!hasBrowser)("in the browser", () => {
  let browser: Browser;
  beforeAll(async () => { browser = await puppeteer.launch({ executablePath, args: process.env.CI ? ["--no-sandbox"] : [] }); });
  afterAll(() => browser?.close());
  const long = "averyveryverylongwordwithoutanyspaces".repeat(4);
  const wide = `# Wide

A ${long} and \`${long}\`.

<Table caption="Wide table" align={["left","left","right","left","left","left","left"]} columns={["Name","Pipe | and \\\\","Cost","D","E","F","G"]} rows={[["one","a | b","$5","dddddddddd","eeeeeeeeeeee","ffffffffffff","gggggggggggg"],["two","c","$9","d","e","f","g"]]} />

<Table caption="Small" columns={["A"]} rows={[["1"]]} />

<Mermaid caption="Flow" source={"flowchart LR\\n A[Start] --> B[Finish]"} />

<Diff file="src/c.ts" patch={"@@ -1 +1 @@\\n-${long}\\n+x"} />

<FileTree label="T" entries={[{ name: "src", children: [{ name: "c.ts" }, { name: "gone.ts" }] }]} />

See [line four](../src/a%20b.ts#L4).
`;

  async function open(run: (page: Page) => Promise<void>, width: number) {
    const { staticExport } = await renderPages({ source: wide, format: "mdx", path: doc });
    const file = join(root, "docs/page.html");
    await writeFile(file, staticExport);
    const page = await browser.newPage();
    try {
      page.setDefaultTimeout(4000);
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(String(error)));
      await page.setViewport({ width, height: 800 });
      await page.goto("file://" + encodeURI(file));
      await run(page);
      expect(errors).toEqual([]);
    } finally {
      await page.close();
    }
  }

  test("the page never scrolls sideways, and only a wide box fades at the side with more", async () => {
    await open(async (page) => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
      const fade = (n: number) => page.evaluate((i) => {
        const box = document.querySelectorAll(".doc-table")[i];
        const style = getComputedStyle(box);
        return [style.getPropertyValue("--fade-start"), style.getPropertyValue("--fade-end")];
      }, n);
      expect(await fade(0)).toEqual(["0px", "28px"]);
      expect(await fade(1)).toEqual(["0px", "0px"]);
      const to = (left: number) => page.evaluate((x) => { document.querySelector(".doc-table")!.scrollTo({ left: x, behavior: "instant" }); return new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))); }, left);
      await to(60);
      expect(await fade(0)).toEqual(["28px", "28px"]);
      await to(99999);
      expect(await fade(0)).toEqual(["28px", "0px"]);
    }, 375);
  }, 20000);

  test("copies a table as Markdown and as a picture", async () => {
    const file = await reviewFile(wide);
    await withLiveReview(file, async (url) => {
      const context = browser.defaultBrowserContext();
      await context.overridePermissions(new URL(url).origin, ["clipboard-read", "clipboard-write", "clipboard-sanitized-write"]);
      const page = await browser.newPage();
      try {
        await page.goto(url);
        await page.bringToFront();
        const press = (label: string) => page.evaluate((text) => ([...document.querySelectorAll(".muse-table-tools button")].find((node) => node.textContent === text) as HTMLElement).focus(), label).then(() => page.keyboard.press("Enter"));
        await press("Copy as Markdown");
        await page.waitForFunction(() => document.querySelector(".muse-table-tools [role=status]")!.textContent === "Copied.");
        expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
          "| Name | Pipe \\| and \\\\ | Cost | D | E | F | G |\n| --- | --- | ---: | --- | --- | --- | --- |\n" +
          "| one | a \\| b | $5 | dddddddddd | eeeeeeeeeeee | ffffffffffff | gggggggggggg |\n| two | c | $9 | d | e | f | g |\n");
        await page.evaluate(() => { document.querySelector(".muse-table-tools [role=status]")!.textContent = ""; });
        await press("Copy as picture");
        await page.waitForFunction(() => document.querySelector(".muse-table-tools [role=status]")!.textContent === "Copied.");
        const picture = await page.evaluate(async () => {
          const [item] = await navigator.clipboard.read();
          const bitmap = await createImageBitmap(await item.getType("image/png"));
          const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
          const draw = canvas.getContext("2d")!;
          draw.drawImage(bitmap, 0, 0);
          const { data } = draw.getImageData(0, 0, bitmap.width, bitmap.height);
          const colors = new Set<string>();
          for (let i = 0; i < data.length; i += 4) colors.add(`${data[i]},${data[i + 1]},${data[i + 2]}`);
          return { types: item.types, width: bitmap.width, height: bitmap.height, colors: colors.size };
        });
        expect(picture.types).toEqual(["image/png"]);
        expect(picture.width).toBeGreaterThan(900);
        expect(picture.height).toBeGreaterThan(200);
        expect(picture.colors).toBeGreaterThan(5);
      } finally {
        await page.close();
      }
    });
  }, 25000);

  test("a file opens beside the page from a link, a listing and a tree", async () => {
    await open(async (page) => {
      const title = () => page.$eval(".muse-source h2", (node) => node.textContent);
      const isOpen = () => page.$eval(".muse-source", (node) => node.matches(":popover-open"));
      await page.evaluate(() => (document.querySelector('main a[href*="a%20b"]') as HTMLElement).focus());
      await page.keyboard.press("Enter");
      expect([await isOpen(), await title()]).toEqual([true, "src/a b.ts"]);
      expect(await page.$eval(".muse-source .is-target", (node) => node.textContent)).toBe("// line four\n");
      expect(await page.$eval(".muse-source__line", (node) => node.textContent)).toBe('export const a = "<b>&amp;</b>";\n');
      expect(page.url()).toEndWith("page.html");
      await page.keyboard.press("Escape");
      expect(await isOpen()).toBe(false);
      expect(await page.evaluate(() => document.activeElement?.textContent)).toBe("line four");
      for (const button of await page.$$(".muse-source__open")) {
        await button.click();
        expect(await title()).toBe("src/c.ts");
        await page.click("[data-source-close]");
      }
      expect(await page.$$eval(".muse-source__open", (nodes) => nodes.map((node) => node.textContent))).toEqual(["src/c.ts", "c.ts"]);
    }, 1280);
  }, 20000);
});
