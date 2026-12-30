import { afterEach, describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import puppeteer, { type Page } from "puppeteer";

import { removeReviewFiles, reviewFile, withLiveReview } from "./support/live-review";

const executablePath = await puppeteer.executablePath();
const source = `# Launch

The first paragraph has **bold words** in it.

A repeated line.

A repeated line.

A longer paragraph that
runs over two source lines.

<Callout title="Note">
Inside a part.
</Callout>
`;

afterEach(removeReviewFiles);

async function withPage(run: (page: Page, file: string) => Promise<void>, width = 1280): Promise<void> {
  const file = await reviewFile(source);
  await withLiveReview(file, async (url) => {
    const browser = await puppeteer.launch({ executablePath, args: process.env.CI ? ["--no-sandbox"] : [] });
    try {
      const page = await browser.newPage();
      await page.setViewport({ width, height: 800 });
      page.setDefaultTimeout(4000);
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(String(error)));
      await page.goto(url);
      await run(page, file);
      expect(errors).toEqual([]);
    } finally {
      await browser.close();
    }
  });
}

const isOpen = (page: Page) => page.$eval(".muse-passage", (node) => node.matches(":popover-open"));
const quote = (page: Page, text: string) => page.waitForFunction((expected) => document.querySelector(".muse-passage:popover-open [data-quote]")?.textContent === expected, {}, text);
const threads = (page: Page, count: number) => page.waitForFunction((n) => document.querySelectorAll("[data-review-summary]").length === n, {}, count);

/** Drag with the mouse from the start of one text to the end of another. */
async function drag(page: Page, from: string, to: string, nth = 0): Promise<void> {
  const points = await page.evaluate((first, last, skip) => {
    const walker = document.createTreeWalker(document.querySelector("article")!, NodeFilter.SHOW_TEXT);
    const find = (text: string, count: number) => {
      walker.currentNode = walker.root;
      while (walker.nextNode()) {
        const at = (walker.currentNode as Text).data.indexOf(text);
        if (at >= 0 && count-- === 0) return { node: walker.currentNode, at };
      }
      throw new Error("no text " + text);
    };
    const edge = (node: Node, at: number, end: boolean) => {
      const range = document.createRange();
      range.setStart(node, end ? at - 1 : at);
      range.setEnd(node, end ? at : at + 1);
      const box = range.getBoundingClientRect();
      return { x: end ? box.right - 0.5 : box.left + 0.5, y: box.top + box.height / 2 };
    };
    const a = find(first, skip);
    const b = find(last, skip);
    return [edge(a.node, a.at, false), edge(b.node, b.at + last.length, true)];
  }, from, to, nth);
  await page.mouse.move(points[0].x, points[0].y);
  await page.mouse.down();
  await page.mouse.move(points[1].x, points[1].y, { steps: 5 });
  await page.mouse.up();
}

describe.skipIf(!process.env.CI && !existsSync(executablePath))("comment popover", () => {
  test("a mouse selection over several lines gets a comment", async () => {
    await withPage(async (page, file) => {
      await drag(page, "longer", "two source");
      await quote(page, "longer paragraph that runs over two source");
      await page.select(".muse-passage [data-intent]", "nitpick");
      expect(await page.$eval(".muse-passage [data-nonblocking]", (node) => (node as HTMLInputElement).checked)).toBe(true);
      await page.type("[data-passage-message]", "Split this");
      await page.click("[data-passage-comment]");
      await threads(page, 1);
      expect(await isOpen(page)).toBe(false);
      expect(await readFile(file, "utf8")).toContain("A {==longer paragraph that\nruns over two source==}{>>Split this<<}");
      expect(await page.$eval("[data-review-summary] .muse-review-meaning", (node) => node.textContent)).toBe("Nitpick. Doesn't block approval.");
    });
  }, 25000);

  test("the second of two equal lines is the one that is marked", async () => {
    await withPage(async (page, file) => {
      await drag(page, "repeated", "repeated", 1);
      await quote(page, "repeated");
      await page.type("[data-passage-message]", "Again?");
      await page.click("[data-passage-comment]");
      await threads(page, 1);
      expect((await readFile(file, "utf8")).split("A repeated line.")).toHaveLength(2);
      expect(await readFile(file, "utf8")).toContain("A repeated line.\n\nA {==repeated==}");
    });
  }, 25000);

  test("a suggestion starts from the selected text", async () => {
    await withPage(async (page, file) => {
      await drag(page, "Inside", "part");
      await quote(page, "Inside a part");
      await page.click("[data-passage-suggest]");
      expect(await page.$eval("[data-passage-message]", (node) => (node as HTMLTextAreaElement).value)).toBe("Inside a part");
      await page.keyboard.press("End");
      await page.keyboard.type(" of it");
      await page.click("[data-passage-comment]");
      await threads(page, 1);
      expect(await readFile(file, "utf8")).toContain("{~~Inside a part~>Inside a part of it~~}");
    });
  }, 25000);

  test("a reviewer can do it all with only the keyboard", async () => {
    await withPage(async (page, file) => {
      for (let i = 0; i < 60 && !(await page.evaluate(() => document.activeElement?.matches("[data-pick]"))); i += 1) await page.keyboard.press("Tab");
      // Picking starts at the first passage in view.
      await page.evaluate(() => scrollTo(0, 0));
      await page.keyboard.press("Enter");
      await page.waitForFunction(() => !(document.querySelector(".muse-pick-hint") as HTMLElement).hidden);
      await quote(page, "Launch");
      await page.keyboard.press("ArrowDown");
      await quote(page, "The first paragraph has bold words in it.");
      await page.keyboard.down("Shift");
      for (let i = 0; i < 8; i += 1) await page.keyboard.press("ArrowLeft");
      await page.keyboard.up("Shift");
      await quote(page, "The first paragraph has bold word");
      await page.keyboard.press("Enter");
      await page.waitForFunction(() => document.activeElement?.matches("[data-passage-message]"));
      await page.keyboard.type("Which ones?");
      await page.keyboard.down("Control");
      await page.keyboard.press("Enter");
      await page.keyboard.up("Control");
      await threads(page, 1);
      expect(await readFile(file, "utf8")).toContain("{==The first paragraph has **bold words**==}{>>Which ones?<<}");
      expect(await page.evaluate(() => document.activeElement?.matches("[data-pick]"))).toBe(true);
    });
  }, 25000);

  test("arrow keys tell equal lines apart", async () => {
    await withPage(async (page, file) => {
      await page.focus("[data-pick]");
      // Picking starts at the first passage in view.
      await page.evaluate(() => scrollTo(0, 0));
      await page.keyboard.press("Enter");
      await quote(page, "Launch");
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowDown");
      await quote(page, "A repeated line.");
      await page.keyboard.press("ArrowDown");
      await new Promise((resolve) => setTimeout(resolve, 300));
      await page.keyboard.press("Enter");
      await page.keyboard.type("This one");
      await page.click("[data-passage-comment]");
      await threads(page, 1);
      expect(await readFile(file, "utf8")).toContain("\nA repeated line.\n\n{==A repeated line.==}");
    });
  }, 25000);

  test("unsent text is never lost without asking", async () => {
    await withPage(async (page, file) => {
      await drag(page, "first", "paragraph");
      await quote(page, "first paragraph");
      await page.type("[data-passage-message]", "Half");
      await page.keyboard.press("Escape");
      expect(await page.$eval("[data-unsent]", (node) => (node as HTMLElement).hidden)).toBe(false);
      expect(await page.$eval("[data-discard]", (node) => node.getBoundingClientRect().bottom <= innerHeight)).toBe(true);
      await page.click("[data-keep]");
      expect(await page.evaluate(() => document.activeElement?.matches("[data-passage-message]"))).toBe(true);

      await page.mouse.click(1000, 30);
      expect([await isOpen(page), await page.$eval("[data-unsent]", (node) => (node as HTMLElement).hidden)]).toEqual([true, false]);
      await drag(page, "Launch", "Launch");
      await quote(page, "first paragraph");

      const asked: string[] = [];
      page.once("dialog", (dialog) => { asked.push(dialog.type()); void dialog.dismiss(); });
      await page.evaluate(() => { location.href = "about:blank"; });
      await page.waitForFunction(() => document.querySelector(".muse-passage"));
      expect(asked).toEqual(["beforeunload"]);
      expect(await page.$eval("[data-passage-message]", (node) => (node as HTMLTextAreaElement).value)).toBe("Half");

      await writeFile(file, source.replace("# Launch", "# Launch day"));
      await page.waitForFunction(() => document.querySelector("h1")!.textContent === "Launch day");
      expect(await page.$eval("[data-passage-message]", (node) => (node as HTMLTextAreaElement).value)).toBe("Half");
      await page.click("[data-discard]").catch(() => page.keyboard.press("Escape"));
      if (await isOpen(page)) await page.click("[data-discard]");
      expect(await isOpen(page)).toBe(false);
      expect(await readFile(file, "utf8")).not.toContain("{==");
    });
  }, 25000);

  test("Escape asks about unsent text wherever the focus is", async () => {
    await withPage(async (page) => {
      await drag(page, "first", "paragraph");
      await quote(page, "first paragraph");
      await page.type("[data-passage-message]", "Half");
      await page.evaluate(() => (document.activeElement as HTMLElement).blur());
      await page.keyboard.press("Escape");
      expect([await isOpen(page), await page.$eval("[data-unsent]", (node) => (node as HTMLElement).hidden)]).toEqual([true, false]);
      expect(await page.$eval("[data-passage-message]", (node) => (node as HTMLTextAreaElement).value)).toBe("Half");
      await page.click("[data-discard]");
      expect(await isOpen(page)).toBe(false);
    });
  }, 25000);

  test("equal text in a hidden tab is not mistaken for the visible one", async () => {
    await withPage(async (page, file) => {
      await writeFile(file, '# Launch\n\n<Tabs label="T" id="t">\n<Tab label="One" id="one">\nEqual text.\n</Tab>\n<Tab label="Two" id="two">\nEqual text.\n</Tab>\n</Tabs>\n');
      await page.waitForFunction(() => document.querySelectorAll('[role="tab"]').length === 2);
      await (await page.$$('[role="tab"]'))[1].click();
      await page.evaluate(() => getSelection()!.selectAllChildren([...document.querySelectorAll("article p")].filter((node) => node.textContent === "Equal text.")[1]));
      await quote(page, "Equal text.");
      await page.type("[data-passage-message]", "Second");
      await page.click("[data-passage-comment]");
      await threads(page, 1);
      expect(await readFile(file, "utf8")).toMatch(/<Tab label="Two" id="two">\s+\{==Equal text\.==\}/);
    });
  }, 25000);

  test("a passage that changed is refused with the text kept", async () => {
    await withPage(async (page, file) => {
      await drag(page, "first", "paragraph");
      await quote(page, "first paragraph");
      await page.type("[data-passage-message]", "Why?");
      await writeFile(file, source.replace("first paragraph", "opening line"));
      await page.waitForFunction(() => document.querySelector("article")!.textContent!.includes("opening line"));
      await page.click("[data-passage-comment]");
      await page.waitForFunction(() => document.querySelector("[data-conflict-now]")!.textContent!.startsWith("The opening line"));
      expect(await page.$eval("[data-passage-message]", (node) => (node as HTMLTextAreaElement).value)).toBe("Why?");
      await page.click("[data-passage-close]");
      await page.click("[data-discard]");
    });
  }, 25000);

  test("a table cell and a part of a diagram get comments", async () => {
    await withPage(async (page, file) => {
      await writeFile(file, '# Launch\n\n<Table id="costs" caption="Costs" columns={["Plan","Price"]} rows={[["Basic","$5"],["Team","$9"]]} />\n\n<Mermaid id="flow" caption="Flow" source={"flowchart LR\\n A[Start] --> B[Finish]"} />\n');
      await page.waitForFunction(() => document.querySelector("[data-comment-diagram]"));
      await drag(page, "$9", "$9");
      await quote(page, "$9");
      await page.type("[data-passage-message]", "Too much");
      await page.click("[data-passage-comment]");
      await threads(page, 1);
      expect(await page.$eval(".muse-review-spot", (node) => node.closest("tr")!.textContent)).toContain("Team");

      const about = () => page.$eval("[data-part]", (node) => (node as HTMLSelectElement).selectedOptions[0].textContent);
      const node = await page.evaluate(() => {
        const box = [...document.querySelectorAll(".muse-diagram-view img")].find((image) => image.getClientRects().length)!;
        box.scrollIntoView({ block: "center", behavior: "instant" });
        const { left, top, width, height } = box.getBoundingClientRect();
        const part = JSON.parse((document.querySelector("[data-muse-nodes]") as HTMLElement).dataset.museNodes!).find(({ id }: { id: string }) => id === "B").box;
        return { x: left + (part[0] + part[2] / 2) * width, y: top + (part[1] + part[3] / 2) * height };
      });
      await page.mouse.click(node.x, node.y);
      await page.waitForFunction(() => document.querySelector(".muse-passage:popover-open"));
      expect(await about()).toBe("Finish");
      expect(await page.$eval("[data-passage-suggest]", (node) => node.getClientRects().length)).toBe(0);
      await page.click("[data-passage-close]");

      await page.focus("[data-comment-diagram]");
      await page.keyboard.press("Enter");
      expect(await about()).toBe("The whole diagram");
      await page.select("[data-part]", "A");
      await page.type("[data-passage-message]", "Where from?");
      await page.click("[data-passage-comment]");
      await threads(page, 2);
      const text = await readFile(file, "utf8");
      expect(text).toContain("node: A");
      expect(text).toContain("row: Team");

      await writeFile(file, text.replace('["Team","$9"]', '["Team","$8"]').replace("A[Start] --> ", ""));
      await page.waitForFunction(() => document.querySelector(".muse-review-summary h3")?.textContent === "Unplaced");
      expect(await page.$$eval(".muse-review-warning", (nodes) => nodes.map((item) => item.textContent))).toEqual(["This spot may have changed since the comment."]);
      expect(await page.$$eval("[data-review-summary]", (nodes) => nodes.length)).toBe(2);
    });
  }, 25000);

  test("lines of code get a comment by mouse and by keyboard", async () => {
    await withPage(async (page, file) => {
      await writeFile(file, '# Launch\n\n<Code file="src/a.ts" code={"const one = 1;\\nconst two = 2;\\nconst three = 3;"} />\n');
      await page.waitForFunction(() => document.querySelectorAll(".doc-code__line").length === 3);
      await drag(page, "one", "two");
      await quote(page, "const one = 1;\nconst two = 2;");
      expect(await page.$eval("[data-passage-suggest]", (node) => node.getClientRects().length)).toBe(0);
      await page.type("[data-passage-message]", "Merge these");
      await page.click("[data-passage-comment]");
      await threads(page, 1);
      const text = await readFile(file, "utf8");
      expect(text).toContain('line: "1"');
      expect(text).toContain('lineEnd: "2"');

      await page.focus("[data-pick]");
      // Picking starts at the first passage in view.
      await page.evaluate(() => scrollTo(0, 0));
      await page.keyboard.press("Enter");
      await quote(page, "Launch");
      for (let i = 0; i < 9 && (await page.$eval("[data-quote]", (node) => node.textContent)) !== "const three = 3;"; i += 1) {
        await page.keyboard.press("ArrowDown");
        await new Promise((resolve) => setTimeout(resolve, 260));
      }
      await quote(page, "const three = 3;");
      await page.keyboard.press("Enter");
      await page.keyboard.type("Why three?");
      await page.click("[data-passage-comment]");
      await threads(page, 2);
      expect(await readFile(file, "utf8")).toContain('line: "3"');
    });
  }, 25000);

  test("fits a phone screen", async () => {
    await withPage(async (page) => {
      await drag(page, "Inside", "part");
      await quote(page, "Inside a part");
      const box = await page.$eval(".muse-passage", (node) => node.getBoundingClientRect().toJSON());
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(375);
      expect(box.bottom).toBeLessThanOrEqual(800);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }, 375);
  }, 25000);
});
