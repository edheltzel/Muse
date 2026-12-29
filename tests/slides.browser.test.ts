import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import puppeteer, { type Browser, type Page } from "puppeteer";

import { inlineDeck, remoteAssets } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/inline-assets";

const template = join(import.meta.dir, "../plugins/Muse/skills/do-muse/templates/slide-deck.html");
const chromeAvailable = existsSync(await puppeteer.executablePath());

describe.skipIf(!chromeAvailable && !process.env.CI)("slide decks", () => {
  let browser: Browser | undefined;
  let folder: string;
  let deck: string;

  beforeAll(async () => {
    folder = await mkdtemp(join(tmpdir(), "muse-slides-"));
    deck = await inlineDeck(await readFile(template, "utf8"));
    browser = await puppeteer.launch({ executablePath: await puppeteer.executablePath(), headless: true, args: process.env.CI ? ["--no-sandbox", "--disable-setuid-sandbox"] : [] });
  });

  afterAll(async () => {
    await browser?.close();
    await rm(folder, { recursive: true, force: true });
  });

  /** Opens the deck from disk and refuses everything the page asks the network for. */
  async function withDeck(html: string, hash: string, run: (page: Page) => Promise<void>): Promise<void> {
    const file = join(folder, "deck.html");
    await writeFile(file, html);
    const page = await browser!.newPage();
    page.setDefaultTimeout(8000);
    const asked: string[] = [];
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(String(error)));
    await page.setRequestInterception(true);
    page.on("request", (request) => {
      if (/^(?:file|data|blob):/.test(request.url())) return void request.continue();
      asked.push(request.url());
      void request.abort();
    });
    try {
      await page.setViewport({ width: 1280, height: 800 });
      await page.goto(pathToFileURL(file).href + hash);
      await page.waitForFunction(() => (window as any).engine);
      await run(page);
      expect(asked).toEqual([]);
      expect(errors).toEqual([]);
    } finally {
      await page.close();
    }
  }

  const shown = (page: Page) => page.evaluate(() => {
    const at = document.elementFromPoint(20, innerHeight / 2)?.closest(".slide");
    return [at?.id, document.querySelector(".deck-counter")?.textContent, location.hash];
  });

  test("draws its diagram in the bundled font with the network off", async () => {
    await withDeck(deck, "", async (page) => {
      const result = await page.evaluate(() => ({
        labels: [...document.querySelectorAll(".muse-diagram-view svg text")].map((node) => node.textContent),
        fonts: [...document.fonts].filter((face) => face.status === "loaded").map((face) => face.family.replaceAll('"', "")),
        tools: document.querySelectorAll(".muse-diagram-tools:not([hidden]) button").length,
      }));
      expect(result.labels).toContain("Edge Worker");
      expect(result.fonts).toContain("Inter Tight");
      expect(result.fonts).toContain("JetBrains Mono");
      expect(result.tools).toBe(5);
    });
  }, 20000);

  test("prints one slide on each page, the slides not yet seen included", async () => {
    await withDeck(deck, "", async (page) => {
      const pdf = Buffer.from(await page.pdf({ preferCSSPageSize: true, printBackground: true })).toString("latin1");
      expect(pdf.match(/\/Type\s*\/Page\b(?!s)/g)?.length).toBe(11);
      expect(pdf).toContain("/MediaBox [0 0 960 540]");
      await page.emulateMediaType("print");
      const slides = await page.$$eval(".slide", (nodes) => nodes.map((node) => [getComputedStyle(node).opacity, getComputedStyle(node).transform]));
      expect(slides.every(([opacity, transform]) => opacity === "1" && transform === "none")).toBe(true);
      expect(await page.$eval(".deck-dots", (node) => getComputedStyle(node).display)).toBe("none");
    });
  }, 20000);

  test("a link by id follows its slide when the deck is reordered, and a link by number goes by position", async () => {
    const slides = deck.match(/<section class="slide[\s\S]*?<\/section>/g)!;
    const moved = deck.replace(slides[7], "").replace(slides[1], () => slides[7] + slides[1]);
    await withDeck(deck, "#slide-phases", async (page) => expect(await shown(page)).toEqual(["slide-phases", "8 / 11", "#slide-phases"]));
    await withDeck(moved, "#slide-phases", async (page) => {
      expect(await shown(page)).toEqual(["slide-phases", "2 / 11", "#slide-phases"]);
      await page.evaluate(() => { location.hash = "#slide-4"; });
      await page.waitForFunction(() => document.querySelector(".deck-counter")?.textContent === "4 / 11");
      expect((await shown(page))[0]).toBe("slide-current-state");
      await page.evaluate(() => { location.hash = "#slide-99"; });
      await new Promise((resolve) => setTimeout(resolve, 300));
      expect((await shown(page))[1]).toBe("4 / 11");
    });
  }, 30000);

  test("a slide id with special characters survives a reload, and a broken link does not stop the deck", async () => {
    const odd = deck.replace('id="slide-phases"', 'id="slide-50% done"');
    for (const hash of ["#slide-50%25%20done", "#slide-50%"]) {
      await withDeck(odd, hash, async (page) => {
        await page.reload();
        await page.waitForFunction(() => (window as any).engine);
        expect((await shown(page))[1]).toBe(hash.includes("done") ? "8 / 11" : "1 / 11");
      });
    }
  }, 30000);

  test("keys on a control belong to the control", async () => {
    await withDeck(deck.replace("<h1 ", '<select id="pick"><option>One<option>Two</select><button id="press">Go</button><h1 '), "", async (page) => {
      await page.evaluate(() => { document.querySelector<HTMLElement>("#press")!.onclick = () => { document.title = "pressed"; }; });
      await page.focus("#pick");
      await page.keyboard.press("ArrowDown");
      await page.focus("#press");
      await page.keyboard.press("Space");
      await new Promise((resolve) => setTimeout(resolve, 600));
      expect([await page.title(), (await shown(page))[1]]).toEqual(["pressed", "1 / 11"]);
    });
  }, 20000);

  test(".only shows the slide without the controls", async () => {
    await withDeck(deck, "#slide-request-flow.only", async (page) => {
      expect((await shown(page))[0]).toBe("slide-request-flow");
      const controls = await page.$$eval(".deck-progress, .deck-dots, .deck-counter, .deck-hints, .muse-diagram-tools", (nodes) => nodes.filter((node) => node.getClientRects().length).length);
      expect(controls).toBe(0);
      expect(await page.evaluate(() => location.hash)).toBe("#slide-request-flow.only");
    });
  }, 20000);

  test("a broken diagram does not stop the deck", async () => {
    await withDeck(deck.replace("graph LR", "graph LR ((("), "", async (page) => {
      expect((await shown(page))[1]).toBe("1 / 11");
      expect(await page.$eval(".slide", (node) => node.classList.contains("visible"))).toBe(true);
    });
  }, 20000);
});

test("a deck without a diagram does not carry Mermaid, and the licenses travel with the parts", async () => {
  const html = await readFile(template, "utf8");
  const withDiagram = await inlineDeck(html);
  const without = await inlineDeck(html.replace(/<pre class="mermaid">[\s\S]*?<\/pre>/, ""));
  expect(withDiagram.length).toBeGreaterThan(2_000_000);
  expect((await inlineDeck(html.replace('<pre class="mermaid">', "<pre class = 'big mermaid'>"))).length).toBeGreaterThan(2_000_000);
  expect(without.length).toBeLessThan(400_000);
  expect(withDiagram).toContain("Knut Sveidqvist");
  expect(without).toContain("SIL OPEN FONT LICENSE");
});

test("finds everything a deck would load, and leaves links and shown code alone", async () => {
  const loads = [
    '<link rel="stylesheet" href="https://a.test/1.css">',
    "<link rel=preconnect href=//a.test/2>",
    '<script src="https://a.test/3.js"></script>',
    '<script type="module">import x from "https://a.test/4.mjs"; await import("https://a.test/5.mjs"); fetch("https://a.test/6.json")</script>',
    "<style>@import 'https://a.test/7.css'; .a { background: url(https://a.test/8.png) }</style>",
    '<img alt="a > b" src="https://a.test/9.png">',
    '<img srcset="local.png 1x, https://a.test/10.png 2x">',
    '<section style="background-image:url(\'https://a.test/11.png\')"></section>',
    '<svg><image href="https://a.test/12.png"/></svg>',
    '<iframe src="https://a.test/13"></iframe>',
    '<img src="https&#58;//a.test/14.png">',
    '<template><img src="https://a.test/15.png"></template>',
  ].join("\n");
  expect(remoteAssets(loads).map((address) => address.replace(/^.*a\.test\//, "").replace(/\..*$/, "")).sort((a, b) => Number(a) - Number(b))).toEqual(["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "13", "14", "15"]);
  expect(remoteAssets('<a href="https://a.test">x</a><link rel="canonical" href="https://a.test"><!-- <script src="https://a.test/x.js"></script> --><pre><code>import x from "https://a.test/y.js"; &lt;img src="https://a.test"&gt;</code></pre><svg xmlns="http://www.w3.org/2000/svg"></svg><script>// see https://a.test\nconst home = "https://a.test";</script>')).toEqual([]);
  await expect(inlineDeck((await readFile(template, "utf8")).replace("</head>", '<script src="https://a.test/z.js"></script></head>'))).rejects.toThrow("https://a.test/z.js");
});
