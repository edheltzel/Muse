import { afterEach, describe, expect, test } from "bun:test";
import { readFile, writeFile } from "node:fs/promises";

import { readSpots, resolveTarget, type Target } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/anchoring";
import { renderPages } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/render-page";
import { readCommentMeta } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/review-data";
import { validateRoughdraftMarkdown } from "../plugins/Muse/vendor/rfm/src/index";
import { passage, removeReviewFiles, reviewFile, saveReview } from "./support/live-review";

afterEach(removeReviewFiles);

const table = (columns: string[], rows: string[][], extra = 'id="costs"') =>
  `<Table ${extra} caption="Costs" columns={${JSON.stringify(columns)}} rows={${JSON.stringify(rows)}} />\n`;
const diagram = (source: string) => `<Mermaid id="flow" caption="Flow" source={${JSON.stringify(source)}} />\n`;
const base = table(["Plan", "Price", "Support"], [["Basic", "$5", "Mail"], ["Team", "$9", "Phone"], ["Large", "$9", "Phone"]]);

const page = async (source: string) => renderPages({ source, format: "mdx" });
const summaryOf = (html: string) => html.slice(html.indexOf('id="muse-review-summary"'));
/** The cell or caption that holds the badge. */
const badgeIn = (html: string) => html.match(/<(td|th|figcaption|p|h3)\b[^>]*>((?:(?!<\/?\1\b)[\s\S])*?)<span class="muse-review-spot"/)?.[2].replace(/<[^>]+>/g, "");

async function commentOn(source: string, input: Partial<Parameters<typeof saveReview>[1]>) {
  const file = await reviewFile(source);
  const saved = await saveReview(file, { action: "comment", message: "Too much", ...input });
  const [id] = Object.keys(readCommentMeta(saved.text));
  return { file, saved, target: readCommentMeta(saved.text)[id].target! };
}

/** Replace the document but keep its comments, the way an agent's edit does. */
async function edited(file: string, from: string, to: string) {
  const text = await readFile(file, "utf8");
  expect(text).toContain(from);
  await writeFile(file, text.replace(from, to));
  return (await page(await readFile(file, "utf8"))).staticExport;
}

describe("comments on table cells", () => {
  const team = { place: passage("$9") };

  test("store the row and column, show on the cell, and stay valid RFM", async () => {
    const { saved, target } = await commentOn(base, team);
    expect(target).toEqual({ block: "costs", row: "Team", column: "Price", quote: "$9" });
    expect(saved.items[0]).toMatchObject({ anchor: "Team, Price, $9", target, text: "Too much", blocks: true });
    expect(validateRoughdraftMarkdown(saved.text).errors).toEqual([]);
    const { staticExport } = await page(saved.text);
    expect(badgeIn(staticExport)).toBe("$9");
    expect(staticExport.indexOf("Team")).toBeLessThan(staticExport.indexOf('class="muse-review-spot"'));
    expect(summaryOf(staticExport)).not.toContain("may have changed");
  });

  const cases: [string, string, "exact" | "moved" | "orphaned", string?][] = [
    ["a moved row", table(["Plan", "Price", "Support"], [["Large", "$9", "Phone"], ["Team", "$9", "Phone"], ["Basic", "$5", "Mail"]]), "exact", "$9"],
    ["a new row and column around it", table(["Plan", "Seats", "Price"], [["Free", "1", "$0"], ["Team", "9", "$9"]]), "exact", "$9"],
    ["a changed value", base.replace('["Team","$9"', '["Team","$8"'), "moved", "$8"],
    ["a renamed column", base.replace('"Price"', '"Cost"'), "moved", "$9"],
    ["a renamed table id", base.replace('id="costs"', 'id="prices"'), "moved", "$9"],
    ["a renamed row whose value stands in two rows", base.replace('"Team"', '"Pro"').replace('"Large","$9"', '"Large","$9"').replace('["Basic","$5"', '["Basic","$9"'), "orphaned"],
    ["a removed row and column", table(["Plan", "Support"], [["Basic", "Mail"]]), "orphaned"],
    ["a deleted table", "Nothing here now.\n", "orphaned"],
  ];
  for (const [name, next, status, cell] of cases) {
    test(`${name}: ${status}`, async () => {
      const { file } = await commentOn(base, team);
      const html = await edited(file, base, next);
      const summary = summaryOf(html);
      expect(summary).toContain("Too much");
      expect(summary).toContain("Team, Price, $9");
      expect(summary.includes("This spot may have changed")).toBe(status === "moved");
      expect(summary.includes("<h3>Unplaced</h3>")).toBe(status === "orphaned");
      expect(badgeIn(html)).toBe(cell);
    });
  }

  test("repeated row names and repeated plain tables stay apart", async () => {
    const twice = table(["Plan", "Price"], [["Team", "$9"], ["Team", "$9"]]);
    const { target } = await commentOn(twice, { place: passage("$9", "$9", 1) });
    expect(target).toMatchObject({ row: "Team (2)", column: "Price" });
    const plain = "<table><tbody><tr><td>a</td></tr><tr><td>x</td></tr></tbody></table>";
    const spots = readSpots(plain + plain);
    const second = spots.filter(({ text }) => text === "x")[1];
    const found = resolveTarget(spots, second.target);
    expect(found).toEqual({ status: "exact", spot: second });
  });

  test("a value of a decision table and its row name", async () => {
    const source = '<DecisionMatrix id="pick" caption="Pick" criteria={[{ label: "Cost", weight: 2 }]} options={[{ name: "Build", scores: [2] }, { name: "Buy", scores: [4] }]} />\n';
    expect((await commentOn(source, { place: passage("4") })).target).toEqual({ block: "pick", row: "Buy", column: "Cost (weight 2)", quote: "4" });
    expect((await commentOn(source, { place: passage("Buy") })).saved.items[0].anchor).toBe("Buy, Option");
  });
});

describe("comments on diagrams", () => {
  const flow = 'flowchart LR\n  A["Start & go"] --> B{Is ok?}\n  B --> C[(Store)]';
  const part = (node: string) => ({ part: { block: "flow", node } });

  test("name the part under the picture", async () => {
    const { target, saved } = await commentOn(diagram(flow), part("A"));
    expect(target).toEqual({ block: "flow", node: "A", quote: "Start & go" });
    expect(saved.items[0].anchor).toBe("Diagram part: Start & go");
    const { staticExport } = await page(saved.text);
    expect(staticExport).toMatch(/Flow<span class="muse-review-spot" id="muse-review-mark-1">Start &amp; go<button/);
  });

  const cases: [string, string, "exact" | "moved" | "orphaned"][] = [
    ["a moved node", 'flowchart LR\n  C --> A["Start & go"]', "exact"],
    ["a renamed node", 'flowchart LR\n  A["Begin"] --> B', "moved"],
    ["a node with a new id", 'flowchart LR\n  Z["Start & go"] --> B', "moved"],
    ["a removed node", "flowchart LR\n  B --> C", "orphaned"],
    ["a diagram that no longer draws", "flowchart nonsense {{{", "orphaned"],
  ];
  for (const [name, next, status] of cases) {
    test(`${name}: ${status}`, async () => {
      const { file } = await commentOn(diagram(flow), part("A"));
      const summary = summaryOf(await edited(file, diagram(flow), diagram(next)));
      expect(summary).toContain("Diagram part: Start &amp; go");
      expect(summary.includes("This spot may have changed")).toBe(status === "moved");
      expect(summary.includes("<h3>Unplaced</h3>")).toBe(status === "orphaned");
    });
  }

  test("the whole diagram, and a part that does not exist", async () => {
    expect((await commentOn(diagram(flow), part(""))).saved.items[0].anchor).toBe("Diagram: Flow");
    await expect(commentOn(diagram(flow), part("nope"))).rejects.toThrow("Select it again");
  });

  test("every kind of node has a box inside the picture", async () => {
    for (const source of [flow, "sequenceDiagram\n  Ann->>Bob: Hi", "stateDiagram-v2\n  [*] --> Idle", "classDiagram\n  Cat <|-- Lion", "erDiagram\n  USER ||--o{ ORDER : has", "flowchart TD\n  A((Round)) --> B([Pill])\n  B --> C{{Hex}}\n  C --> D>Flag]"]) {
      const { content } = await page(diagram(source));
      const nodes = JSON.parse(content.match(/data-muse-nodes="([^"]*)"/)![1].replaceAll("&quot;", '"').replaceAll("&amp;", "&").replaceAll("&#x27;", "'"));
      expect(nodes.length).toBeGreaterThan(1);
      for (const { id, box } of nodes.slice(1)) {
        expect([id, box?.every((value: number) => value >= 0 && value <= 1)]).toEqual([id, true]);
      }
    }
  });
});

describe("comments on other built text", () => {
  const steps = '<Steps label="Plan" id="s">\n<Step id="one" title="Ship it" status="todo">\nBody.\n</Step>\n<Step id="two" title="Ship it" status="todo">\nBody two.\n</Step>\n</Steps>\n';

  test("the second of two equal lines, which is kept when the first goes", async () => {
    const lines = readSpots((await page(steps)).content).filter(({ text }) => text!.includes("Ship it"));
    expect(lines).toHaveLength(2);
    const quote = lines[0].text!;
    const { file, target } = await commentOn(steps, { place: passage(quote, quote, 1) });
    expect(target).toEqual({ quote, nth: 1 });
    const html = await edited(file, '<Step id="one" title="Ship it" status="todo">\nBody.\n</Step>\n', "");
    expect(summaryOf(html)).toContain("This spot may have changed");
  });

  test("a comment on the document says so, and changing it keeps its spot", async () => {
    const { saved } = await commentOn(base, { place: passage("$5") });
    const file = await reviewFile(saved.text);
    const { items } = await saveReview(file, { action: "block", targetId: saved.items[0].id, message: "", blocks: false });
    expect(items[0]).toMatchObject({ blocks: false, target: { row: "Basic" } });
    const { text } = await saveReview(file, { action: "comment", message: "All good" });
    expect(summaryOf((await page(text)).staticExport)).toContain(">The document</span>");
  });

  test("damaged saved data never breaks the page", async () => {
    const { saved } = await commentOn(base, { place: passage("$5") });
    for (const bad of ["target: 5", "target: {}", "target: { quote: 7, row: 1 }"]) {
      const text = saved.text.replace(/target:\n(?:\s{6}.*\n?)+/, bad + "\n");
      expect(text).toContain(bad);
      expect(summaryOf((await page(text)).staticExport)).toContain("Too much");
    }
  });
});

test("a target that fits several places is left unplaced", () => {
  const target: Target = { block: "t", row: "gone", column: "B", quote: "x" };
  const spot = (row: string) => ({ at: 0, target: { ...target, row } });
  expect(resolveTarget([spot("1"), spot("2")], target)).toEqual({ status: "orphaned" });
  expect(resolveTarget([spot("1")], target)).toMatchObject({ status: "moved" });
});
