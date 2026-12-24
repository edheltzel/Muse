import { describe, expect, test } from "bun:test";
import { join } from "node:path";

import { loadPlanFolder } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/mdx-loader.ts";
import { renderPlanHtml } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/render.ts";

const fixtures = join(import.meta.dir, "fixtures", "interactive-plans");
const runtimeMarker = "Third-party notices for mermaid";

async function render(fixture: string, staticMode: boolean): Promise<string> {
  return renderPlanHtml(await loadPlanFolder(join(fixtures, fixture)), staticMode);
}

describe("offline Mermaid", () => {
  for (const staticMode of [true, false]) {
    const mode = staticMode ? "static export" : "interactive page";

    test(`${mode} with a diagram inlines the Mermaid runtime and loads nothing remote`, async () => {
      const html = await render("minimal-plan", staticMode);
      expect(html).toContain(runtimeMarker);
      expect(html).not.toMatch(/<script[^>]+\ssrc=/i);
      expect(html).not.toMatch(/https?:\/\/cdn\./i);
      expect(html).not.toContain("jsdelivr");
      expect(html).not.toContain("integrity=");
    });

    test(`${mode} without a diagram carries no Mermaid runtime`, async () => {
      const html = await render("recap-with-diff", staticMode);
      const withDiagram = await render("minimal-plan", staticMode);
      expect(html).not.toContain(runtimeMarker);
      expect(html).not.toMatch(/<script[^>]+\ssrc=/i);
      expect(html).not.toContain("jsdelivr");
      expect(html.length).toBeLessThan(withDiagram.length - 2_000_000);
    });
  }
});
