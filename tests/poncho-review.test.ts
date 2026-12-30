import { appendRoughdraftDocumentComment } from "../plugins/Muse/vendor/rfm/src/index";
import { renderPageFile, renderPages } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/render-page";
import { expect, test } from "bun:test";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const text = 'Ship {==after QA==}{>>Who owns QA?<<}{id="c1" by="Ed"}{>>Mara.<<}{id="c2" re="c1" by="AI"} {++today++}.';
for (const mode of ["md", "mdx"]) {
  test("review marks in both exports: " + mode, async () => {
    const root = await mkdtemp(join(tmpdir(), "poncho-marks-"));
    const path = join(root, "plan." + mode);
    await writeFile(path, "# {==Release==}\n\n" + text);
    const result = await renderPageFile(mode === "md" ? path : root);
    expect(result.parseError).toBeUndefined();
    for (const file of [result.indexPath, result.staticExportPath]) {
      const html = await readFile(file, "utf8");
      expect(html.includes("\uE000mr")).toBe(false);
      expect(html.includes("{==")).toBe(false);
      expect(html.includes("<mark")).toBe(true);
      expect(html.includes('data-review-summary="c1"')).toBe(true);
      expect(html.includes("Mara.")).toBe(true);
      expect(html.includes("<ins")).toBe(true);
    }
  });
}

test("review ids avoid ids the document already uses", async () => {
  const { index } = await renderPages({ source: '<div id="muse-review-other">x</div>\n\n' + text, format: "mdx" });
  expect(index).toContain('id="muse-review-2-summary"');
  expect(index).not.toContain('id="muse-review-summary"');
});

test("a marked checklist item reaches the page and the handoff as plain text", async () => {
  const { index, parts } = await renderPages({ source: '<Checklist label="Checks">\nqa | {==Ship==}{>>Ready?<<}{id="c1" by="Ed" at="2026-12-23T12:00:00Z"} | required\n</Checklist>\n', format: "mdx" });
  expect(parts.checks).toEqual([{ id: "qa", label: "Ship", required: true }]);
  expect(index).toContain("<mark");
});

test("a mark on a checklist id is refused", async () => {
  await expect(renderPages({ source: '<Checklist label="Checks">\n{==qa==} | Ship | required\n</Checklist>\n', format: "mdx" })).rejects.toThrow("must start with a letter");
});

test("document-only comments appear as notes without exposing YAML", async () => {
  const source = appendRoughdraftDocumentComment("Release notes\n", {
    author: "Ed", message: "Check dates", at: "2026-12-17T12:00:00Z",
  });
  for (const format of ["md", "mdx"] as const) {
    const pages = await renderPages({ source, format });
    for (const html of [pages.index, pages.staticExport]) {
      expect(html.includes('data-review-summary="c1"')).toBe(true);
      expect(html.includes("Check dates")).toBe(true);
      expect(html.includes("comments:")).toBe(false);
    }
  }
});

test("timeline review threads survive alongside a chart in both exports", async () => {
  const chart = await readFile(join(import.meta.dir, "../plugins/Muse/components/Chart/example.mdx"), "utf8");
  const source = chart + '\n\n<Timeline label="Release">\n<Event date="2026-12" title="Launch">' + text + '</Event>\n</Timeline>';
  const pages = await renderPages({ source, format: "mdx" });
  for (const html of [pages.index, pages.staticExport]) {
    expect(html.includes("<table")).toBe(true);
    expect(html.includes('data-review-summary="c1"')).toBe(true);
    expect(html.includes("Mara.")).toBe(true);
    expect(html.includes("\uE000mr")).toBe(false);
  }
});

test("offline diagrams and reviewed document recipes share both exports", async () => {
  const examples = await Promise.all(["PlanSummary", "DecisionMatrix", "RiskRegister", "Mermaid", "Wireframe"].map((name) =>
    readFile(join(import.meta.dir, "../plugins/Muse/components", name, "example.mdx"), "utf8"),
  ));
  const root = await mkdtemp(join(tmpdir(), "muse-recipes-review-"));
  await writeFile(join(root, "plan.mdx"), [text, ...examples].join("\n\n"));
  const result = await renderPageFile(root);
  expect(result.parseError).toBeUndefined();
  const files = [result.indexPath, result.staticExportPath];
  const snapshots = await Promise.all(files.map(file => readFile(file, "utf8")));
  expect((await renderPageFile(root)).parseError).toBeUndefined();
  for (const [index, file] of files.entries()) {
    const html = await readFile(file, "utf8");
    expect(html === snapshots[index]).toBe(true);
    expect(html.includes('class="muse-diagram"')).toBe(true);
    expect(html.includes('data-review-summary="c1"')).toBe(true);
    expect(html.includes("Mara.")).toBe(true);
    expect(html.includes("\uE000mr")).toBe(false);
  }
});

test("R1-02 protected literals stay out of review threads and cannot be resolved", async () => {
  const { saveFeedback, version } = await import("../plugins/Muse/skills/do-muse/tools/interactive-plan/document-review");
  const source = 'Live {>>yes<<}{id="c1" by="Ed" at="2026-12-23T12:00:00Z"}\n\n<Code code={\'{>>literal code prop<<}{id="c2" by="Ed" at="2026-12-23T12:00:00Z"}\'} />\n';
  const pages = await renderPages({ source, format: "mdx" });
  for (const html of [pages.index, pages.staticExport]) {
    expect(html.includes('data-review-summary="c1"')).toBe(true);
    expect(html.includes('data-review-summary="c2"')).toBe(false);
  }
  const file = join(await mkdtemp(join(tmpdir(), "poncho-r1-02-")), "plan.mdx");
  await writeFile(file, source);
  for (const action of ["resolve", "reply"] as const) {
    await expect(saveFeedback(file, { action, targetId: "c2", message: "ok", version: version(source) }, { content: "", parts: { questions: [], checks: [], pending: [], scope: [], decisions: [], risks: [] } })).rejects.toThrow("not a review comment");
  }
  expect(await readFile(file, "utf8")).toBe(source);
});
