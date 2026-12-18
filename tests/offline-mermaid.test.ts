import { expect, test } from "bun:test";
import { renderPages } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/render-page";

const render = (source: string) => renderPages({ source, format: "mdx", path: "graph.mdx" });

test("offline diagram includes both SVG palettes, caption, source and controls", async () => {
  const pages = await render('<Mermaid caption="Review loop" source={"flowchart LR\\n A[Review] --> B[Approve]"} />');
  for (const html of [pages.index, pages.staticExport]) {
    const images = [...html.matchAll(/src="data:image\/svg\+xml;base64,([^"]+)"/g)];
    expect(images).toHaveLength(2);
    for (const image of images) {
      const svg = Buffer.from(image[1], "base64").toString();
      expect(svg).toContain("<svg");
      expect(svg).toContain("Approve");
      expect(svg).not.toContain("@import");
    }
    expect(html).toContain('alt="Review loop"');
    expect(html).toContain("Diagram source");
    expect(html).toContain("Zoom in");
    expect(html).not.toContain("unsafe-inline");
  }
});

test("semicolon statements render like Mermaid, keeping semicolons inside labels", async () => {
  const { index } = await render('<Mermaid caption="Inline" source={"graph TD; A[\\"x;y\\"]-->B; B-->C"} />');
  const images = [...index.matchAll(/src="data:image\/svg\+xml;base64,([^"]+)"/g)];
  expect(images).toHaveLength(2);
  const svg = Buffer.from(images[0][1], "base64").toString();
  expect(svg).toContain("x;y");
  expect([...svg.matchAll(/data-label="([^"]*)"/g)].map((match) => match[1])).toEqual(["x;y", "B", "C"]);
});

test("unsupported syntax leaves escaped, expanded source", async () => {
  const { index } = await render('<Mermaid caption="Fallback" source={"bogus <script>"} />');
  expect(index).toContain("<details open");
  expect(index).toContain("bogus &lt;script&gt;");
  expect(index).not.toContain("bogus <script>");
});
