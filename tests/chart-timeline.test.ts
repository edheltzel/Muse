import { expect, test } from "bun:test";
import { Window } from "happy-dom";
import { renderPage } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/render-page";

const render = (source: string) => renderPage({ source, format: "mdx", path: "report.mdx" });
const chart = (kind: string, data: unknown[], key = "net") =>
  '<Chart kind="' + kind + '" title="Net sales" summary="Returns exceeded sales in May." x="month" series={[{key:"' + key + '",label:"Net"}]} data={' + JSON.stringify(data) + '} />';

for (const kind of ["bar", "line"]) {
  test(kind + " renders accessible SVG and keeps the signed source values in its table", async () => {
    const html = await render(chart(kind, [{ month: "May", net: -12.5 }, { month: "June", net: 0 }]));
    const window = new Window({ settings: { disableJavaScriptEvaluation: true } });
    try {
      const doc = new window.DOMParser().parseFromString(html, "text/html");
      expect(doc.querySelector('svg[role="img"] title')?.textContent).toBe("Net sales");
      expect(doc.querySelector('svg[role="img"] desc')?.textContent).toContain("Returns exceeded sales");
      expect(Array.from(doc.querySelectorAll("details tbody td"), cell => cell.textContent)).toEqual(["-12.5", "0"]);
    } finally {
      await window.happyDOM.close();
    }
  });
}

test("one long label and a single point still produce a chart", async () => {
  expect(await render(chart("line", [{ month: "Quarterly renewal window".repeat(5), net: 0 }]))).toContain('data-block="chart"');
});

for (const source of [chart("bar", [{ month: "May" }]), chart("bar", [{ month: "May", net: "3" }]), chart("line", [{ month: "May", net: 1e16 }]), chart("pie", []), chart("line", [{ net: 1 }]), '<Timeline label="Work"><Step title="Bad" /></Timeline>', '<Timeline label="Work"><Event date="2025-02-29" title="Bad" /></Timeline>']) {
  test("rejects invalid input with source location: " + source, async () => {
    await expect(render("# Report\n\n" + source)).rejects.toThrow(/report.mdx:3:/);
  });
}

test("timeline prints a leap day, month and status", async () => {
  const html = await render('<Timeline label="Releases"><Event date="2024-02-29" status="done" title="Shipped" /><Event date="2024-03" title="Check" /></Timeline>');
  expect(html).toContain('dateTime="2024-02-29"');
  expect(html).toContain('dateTime="2024-03"');
  expect(html).toContain(">Done<");
});
