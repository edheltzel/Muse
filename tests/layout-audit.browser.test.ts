import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import puppeteer from "puppeteer";

import { checkFile } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/check";
import { inlineDeck } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/inline-assets";
import { withHome } from "./support/muse-command";

const chrome = await puppeteer.executablePath();
const before = process.env.MUSE_CHROME;
let folder: string;

beforeAll(async () => {
  process.env.MUSE_CHROME = chrome;
  folder = await mkdtemp(join(tmpdir(), "muse-layout-"));
});
afterAll(async () => {
  if (before === undefined) delete process.env.MUSE_CHROME;
  else process.env.MUSE_CHROME = before;
  await rm(folder, { recursive: true, force: true });
});

const template = await readFile(join(import.meta.dir, "../plugins/Muse/skills/do-muse/templates/slide-deck.html"), "utf8");

describe.skipIf(!existsSync(chrome) && !process.env.CI)("muse check on the layout", () => {
  /** The problems of a small deck: `anchor: message`. */
  async function deck(...slides: string[]): Promise<string[]> {
    const file = join(folder, "deck.html");
    const css = "*{margin:0;box-sizing:border-box}body{background:#fff;color:#111;font:20px/1.4 sans-serif}.deck{height:100vh;overflow:auto}.slide{position:relative;height:100vh;overflow:hidden;padding:40px}";
    await writeFile(file, `<!doctype html><style>${css}</style><div class="deck">${slides.map((slide, i) => `<section class="slide" id="slide-s${i + 1}">${slide}</section>`).join("")}</div>`);
    const { problems, path } = await checkFile(file);
    return problems.map(({ at, message }) => `${at.replace(pathToFileURL(path).href, "")}: ${message}`);
  }

  test("reports each kind of problem once, on its own slide", async () => {
    const found = await deck(
      "<p>Fine</p>",
      '<div style="height:40px;overflow:hidden"><p>First line</p><p>Second line</p></div>',
      `<p style="white-space:nowrap">${"A long line that does not end. ".repeat(8)}</p>`,
      '<p style="position:absolute;top:100px;left:40px">Under this</p><p style="position:absolute;top:104px;left:60px">On this</p>',
      '<p>Hidden words</p><div style="position:absolute;top:30px;left:0;width:300px;height:60px;background:#fff"></div>',
      '<p style="color:#999">Faint</p>',
      '<p style="opacity:.4">Seen through</p>',
      `<div style="padding-top:600px">${"<p>Too much for one slide</p>".repeat(6)}</div>`,
    );
    expect(found.map((line) => line.split('"')[0])).toEqual([
      "#slide-s2: clipped text ", "#slide-s3: clipped text ", "#slide-s8: clipped text ", "#slide-s4: overlapping text ", "#slide-s5: covered text ", "#slide-s6: weak contrast ", "#slide-s7: weak contrast ",
    ]);
    expect(found[0]).toContain('"Second line"');
    expect(found[3]).toContain('it lies on top of "Under this"');
    expect(found[5]).toEndWith("contrast 2.84:1, and 4.5:1 is needed (1280 px light, 1280 px dark)");
  }, 30000);

  test("leaves alone what a reader can reach or is not meant to read", async () => {
    expect(await deck(
      `<div style="overflow-x:auto;width:300px"><p style="white-space:nowrap">${"Scroll to read this. ".repeat(20)}</p></div>`,
      '<p style="width:120px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">Shortened on purpose</p>',
      '<span style="position:absolute;width:1px;height:1px;overflow:hidden">For screen readers</span><p>Text</p>',
      '<span aria-hidden="true" style="position:absolute;top:40px;font-size:90px;opacity:.06">01</span><p>On the number</p>',
      '<h1 style="font-size:90px;line-height:.9">Tight<br>heading</h1><p>Text with <code>code</code>, <b>bold</b><sup>1</sup> and <a href="#">a link</a>.</p>',
      '<p hidden>Not shown</p><details><summary>More</summary><p style="color:#eee">Closed</p></details>',
      '<div style="background:#111;color:#eee"><p>Light on dark</p></div><p style="background:linear-gradient(#fff,#fff);color:#777">Unknown background</p>',
    )).toEqual([]);
  }, 30000);

  test("the slide template passes, and a sheet shows its slides", async () => {
    const file = join(folder, "template.html");
    const sheet = join(folder, "sheet.png");
    await writeFile(file, await inlineDeck(template));
    expect(await checkFile(file, sheet)).toMatchObject({ problems: [], layout: "checked" });
    const png = await readFile(sheet);
    expect(png.subarray(1, 4).toString()).toBe("PNG");
    expect([png.readUInt32BE(16), png.readUInt32BE(20) > 900]).toEqual([1360, true]);
  }, 30000);

  test("a document with every part passes at both widths", async () => {
    expect((await checkFile(join(import.meta.dir, "../plugins/Muse/components/showcase.generated.mdx"))).problems).toEqual([]);
  }, 30000);

  test("points to the block of a page that is too wide on a phone", async () => {
    const file = join(folder, "wide.html");
    await writeFile(file, `<!doctype html><meta name="viewport" content="width=device-width"><h1 id="page">Page</h1><h2 id="costs">Costs</h2><p style="white-space:nowrap">${"Wide words ".repeat(10)}</p><h2 id="after">After</h2>`);
    const { problems, path } = await checkFile(file);
    expect(problems).toEqual([{ at: `${pathToFileURL(path).href}#costs`, message: expect.stringMatching(/^text outside the page "Wide words .*\(375 px dark\)$/) }]);
  }, 30000);

  test("a deck that does not start is an error, not a pass", async () => {
    const file = join(folder, "dead.html");
    await writeFile(file, (await inlineDeck(template)).replace("window.engine = new SlideEngine();", ""));
    await expect(checkFile(file)).rejects.toThrow("The slides did not start");
  }, 30000);

  test("leaves no Chrome profile behind", async () => {
    const profiles = async () => (await readdir(tmpdir())).filter((name) => name.startsWith("muse-chrome-") || name.startsWith("muse-check-")).length;
    const start = await profiles();
    await deck("<p>Fine</p>");
    process.env.MUSE_CHROME = join(folder, "deck.html");
    await expect(checkFile(join(folder, "deck.html"))).rejects.toThrow();
    process.env.MUSE_CHROME = chrome;
    expect(await profiles()).toBe(start);
  }, 30000);
});

test("without Chrome the command says that it checked nothing and exits with 2", async () => {
  await withHome(async ({ muse, write }) => {
    const file = await write("plain.md", "# Fine\n");
    const result = await muse("check", file);
    expect(result.code).toBe(2);
    expect(result.out).toStartWith("The layout was not checked. MUSE_CHROME points to");
    expect(result.out).not.toContain("No problems found");
    expect((await muse("check", file, "--json")).json()).toMatchObject({ layout: "not checked", problems: [] });
    expect((await muse("check", file, "--sheet")).err).toContain("Usage: muse check");
  }, { MUSE_CHROME: "/no/such/browser" });
  await withHome(async ({ muse, write }) => {
    const result = await muse("check", await write("plain.md", "# Fine\n"));
    expect([result.code, result.out]).toEqual([2, "The layout was not checked. Chrome did not start."]);
  }, { MUSE_CHROME: Bun.which("false")! });
}, 30000);
