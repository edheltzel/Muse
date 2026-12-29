import { describe, expect, test } from "bun:test";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { renderPage, renderPages } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/render-page";

const render = (source: string) => renderPage({ source, format: "mdx", path: "recipes.mdx" });
const matrix = `<DecisionMatrix caption="Delivery options" criteria={[{label:"Speed",weight:60},{label:"Cost",weight:40}]} chosen="Rail">
Rail | 4 | 5
Road | 5 | 2
</DecisionMatrix>`;
const risks = `<RiskRegister caption="Delivery risks">
Delay | [warn] Medium | [stop] High | Reserve a backup route
Damage | [ok] Low | [warn] Medium | Inspect on arrival
</RiskRegister>`;
const summary = `<PlanSummary label="Delivery plan" items={[{label:"Parcels",value:"120"},{label:"Arrival",value:"Friday"}]}>
Ship by **rail** and reserve a fallback route.
</PlanSummary>`;

test("document recipes compose and keep their accessible labels", async () => {
  const source = [summary, matrix, risks].join("\n\n");
  const html = await render(source);
  for (const value of ["<strong>rail</strong>", "Parcels", "4.4", "3.8", "Chosen", "Likelihood", "Impact", "Reserve a backup route", 'data-tone="stop"']) expect(html).toContain(value);
});

for (const [reason, source] of [
  ["unknown choice", matrix.replace('chosen="Rail"', 'chosen="Air"')],
  ["missing score", matrix.replace("4 | 5", "4")],
  ["invalid score", matrix.replace("4 | 5", "4 | 5x")],
  ["out of range", matrix.replace("4 | 5", "4 | 6")],
  ["duplicate option", matrix.replace("Road", "Rail")],
  ["missing chip", risks.replace("[stop] High", "High")],
  ["missing mitigation", risks.replace(" | Inspect on arrival", "")],
]) test(reason, async () => { await expect(render(source)).rejects.toThrow(/recipes.mdx:\d+:\d+/); });

describe("the example in every command", async () => {
  const folder = join(import.meta.dir, "../plugins/Muse/commands");
  const kinds: Record<string, string> = { "generate-visual-plan.md": "plan", "generate-visual-recap.md": "recap", "pr-walkthrough.md": "walkthrough" };
  for (const name of await readdir(folder)) {
    test(name, async () => {
      const text = await readFile(join(folder, name), "utf8");
      const examples = [...text.matchAll(/^```mdx\n([\s\S]*?)^```$/gm)].map((match) => match[1]);
      expect(examples).toHaveLength(1);
      const { staticExport, readiness } = await renderPages({ source: examples[0], format: "mdx", path: name });
      expect(staticExport).toMatch(/<title>[^<]+<\/title>/);
      expect(staticExport).not.toContain("Diagram unavailable");
      if (kinds[name]) expect(examples[0]).toContain(`kind: ${kinds[name]}\n`);
      // Only these ask for something before they can be approved.
      expect(readiness.blockers.length > 0).toBe(["generate-visual-plan.md", "pr-walkthrough.md"].includes(name));
      expect(examples[0]).not.toContain("<Pending");
      expect(text.slice(text.lastIndexOf("```"))).toMatch(/`muse open \S+( --json| --no-watch)`/);
      expect(text).not.toMatch(/\.html|<style|css/i);
    });
  }
});
