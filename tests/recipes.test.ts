import { expect, test } from "bun:test";
import { renderPage } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/render-page";
import { planNeedsInteractiveRenderer } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/routing";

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
  expect(await planNeedsInteractiveRenderer(source, "recipes.mdx")).toBe(false);
  const html = await render(source);
  for (const value of ["<strong>rail</strong>", "Parcels", "4.4", "3.8", "Chosen", "Likelihood", "Impact", "Reserve a backup route", 'data-tone="stop"']) expect(html).toContain(value);
});

for (const name of ["DecisionMatrix", "RiskRegister", "PlanSummary"]) {
  test(name + " keeps legacy routing", async () => {
    const old = '<' + name + ' id="old" title="Old">Body</' + name + '>';
    expect(await planNeedsInteractiveRenderer(old, "recipes.mdx")).toBe(true);
    await expect(planNeedsInteractiveRenderer(old + "\n\n" + summary, "recipes.mdx")).rejects.toThrow("mixes interactive-only");
  });
}

for (const [reason, source] of [
  ["unknown choice", matrix.replace('chosen="Rail"', 'chosen="Air"')],
  ["missing score", matrix.replace("4 | 5", "4")],
  ["invalid score", matrix.replace("4 | 5", "4 | 5x")],
  ["out of range", matrix.replace("4 | 5", "4 | 6")],
  ["duplicate option", matrix.replace("Road", "Rail")],
  ["missing chip", risks.replace("[stop] High", "High")],
  ["missing mitigation", risks.replace(" | Inspect on arrival", "")],
]) test(reason, async () => { await expect(render(source)).rejects.toThrow(/recipes.mdx:\d+:\d+/); });
