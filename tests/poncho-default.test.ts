import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { cp, mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { renderPlanFolder } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/render.ts";
import { servePlan } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/server.ts";
import { readReviewSnapshot } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/state-store.ts";

const root = join(import.meta.dir, "..");
const tool = join(root, "plugins/Muse/skills/do-muse/tools/interactive-plan");
const fixtures = join(root, "tests/fixtures/interactive-plans");
const ELDRITCH = /#(?:8a69f7|0ad6ff|fb5bb6|a48cf2|04d1f9|f265b5|37f499|212337)\b/i;
const OLD_FONTS = /Space Grotesk|Barlow Condensed/;

function expectPoncho(html: string, label: string) {
  expect(`${label} ${html.includes("--page: #f3f1ea")}`).toBe(`${label} true`);
  expect(`${label} ${html.includes('"Inter Tight"')}`).toBe(`${label} true`);
  expect(`${label} ${html.includes('"JetBrains Mono"')}`).toBe(`${label} true`);
  expect(`${label} ${html.match(ELDRITCH)?.[0] ?? "none"}`).toBe(`${label} none`);
  expect(`${label} ${html.match(OLD_FONTS)?.[0] ?? "none"}`).toBe(`${label} none`);
}

let dir: string;
beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "muse-poncho-default-"));
});
afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
});

async function copyFixture(name: string): Promise<string> {
  const target = join(dir, `${name}-${Math.random().toString(36).slice(2)}`);
  await cp(join(fixtures, name), target, { recursive: true });
  return target;
}

describe("Poncho is the default look", () => {
  for (const name of ["component-library-showcase", "minimal-plan", "recap-with-diff", "ui-plan-with-canvas"]) {
    test(`render with no flag: ${name}`, async () => {
      const planDir = await copyFixture(name);
      const { indexPath, staticExportPath } = await renderPlanFolder(planDir);
      expectPoncho(await readFile(indexPath, "utf8"), "index.html");
      expectPoncho(await readFile(staticExportPath, "utf8"), "static-export.html");
    });
  }

  test("the installed runtime renders Poncho with no flag", async () => {
    const planDir = await copyFixture("minimal-plan");
    const proc = Bun.spawnSync(["bun", join(tool, "runtime.mjs"), "render", planDir], { cwd: root });
    expect(proc.exitCode).toBe(0);
    expectPoncho(await readFile(join(planDir, "dist/index.html"), "utf8"), "runtime index.html");
  });

  test("serve answers with the Poncho page", async () => {
    const planDir = await copyFixture("minimal-plan");
    const server = await servePlan(planDir, 0);
    try {
      const html = await (await fetch(`http://127.0.0.1:${server.port}/`)).text();
      expectPoncho(html, "served page");
    } finally {
      await server.stop(true);
    }
  });

  test("Poncho's fonts ship with the page and the old ones do not", async () => {
    const planDir = await copyFixture("minimal-plan");
    await renderPlanFolder(planDir);
    const assets = (await readdir(join(planDir, "dist/assets"))).filter((file) => file.endsWith(".woff2")).sort();
    expect(assets.some((file) => file.startsWith("inter-tight-"))).toBe(true);
    expect(assets.some((file) => file.startsWith("jetbrains-mono-"))).toBe(true);
    expect(assets.filter((file) => /space-grotesk|barlow/.test(file))).toEqual([]);
  });

  test("the shipped DESIGN.md is Poncho's", async () => {
    const design = await readFile(join(root, "plugins/Muse/DESIGN.md"), "utf8");
    expect(design).toContain("Poncho");
    expect(design).toContain("#f3f1ea");
    expect(design.match(ELDRITCH)?.[0] ?? "none").toBe("none");
    expect(design.match(OLD_FONTS)?.[0] ?? "none").toBe("none");
  });

  test("the HTML templates carry no Eldritch colours or fonts", async () => {
    const templates = join(root, "plugins/Muse/skills/do-muse/templates");
    for (const file of (await readdir(templates)).filter((name) => name.endsWith(".html"))) {
      const html = await readFile(join(templates, file), "utf8");
      expect(`${file} ${html.match(ELDRITCH)?.[0] ?? "none"}`).toBe(`${file} none`);
      expect(`${file} ${html.match(OLD_FONTS)?.[0] ?? "none"}`).toBe(`${file} none`);
    }
  });
});

for (const extension of ["md", "mdx"]) {
  test(`no flag uses the document renderer for .${extension} in render and serve`, async () => {
    const folder = join(dir, extension);
    const source = extension === "md" ? "# Paper\n\n{1+1}" : '<StatusChip tone="ok" label="Ready" />';
    await Bun.write(join(folder, `plan.${extension}`), source);
    const result = Bun.spawnSync(["bun", join(tool, "runtime-entry.ts"), "render", folder]);
    expect(result.exitCode).toBe(0);
    const page = await readFile(join(folder, "dist/index.html"), "utf8");
    expect(page.includes("Content-Security-Policy")).toBe(true);
    expect(page.includes(extension === "md" ? "{1+1}" : 'class="doc-chip"')).toBe(true);
    expectPoncho(await readFile(join(folder, "dist/static-export.html"), "utf8"), "document");
    const server = await servePlan(folder);
    try {
      const base = `http://127.0.0.1:${server.port}`;
      expect(await (await fetch(base)).text()).toBe(page);
      expect(await (await fetch(`${base}/design/patterns/tokens.css`)).text()).toContain("--page: #f3f1ea");
      expect((await fetch(`${base}/design/DESIGN.md`)).status).toBe(404);
    } finally {
      await server.stop(true);
    }
  });
}

describe("routing follows the actual MDX parts, not mentions of them", () => {
  const FM = "---\ntitle: Routed\nkind: plan\nslug: routed\n---\n\n";
  const SUMMARY = `<PlanSummary id="summary" status="Draft" title="Routed">Intro text.</PlanSummary>\n\n`;

  async function writePlan(source: string): Promise<string> {
    const folder = join(dir, `routed-${Math.random().toString(36).slice(2)}`);
    await Bun.write(join(folder, "plan.mdx"), source);
    return folder;
  }

  test("an interactive part mentioned in a code fence stays a native document", async () => {
    const folder = await writePlan(`${FM}# Routed\n\n\`\`\`mdx\n<ApprovalGate />\n\`\`\`\n\nHello\n`);
    const { indexPath } = await renderPlanFolder(folder);
    const html = await readFile(indexPath, "utf8");
    expect(html.includes("Content-Security-Policy")).toBe(true);
    expect(html.includes("ApprovalGate")).toBe(true);
    expect(html.includes("ve-ip-")).toBe(false);
  });

  test("an interactive part mentioned in inline code stays a native document", async () => {
    const folder = await writePlan(`${FM}# Routed\n\nUse \`<ApprovalGate />\` like this.\n\n<Callout id="c" tone="tip">Hi</Callout>\n`);
    const { indexPath } = await renderPlanFolder(folder);
    const html = await readFile(indexPath, "utf8");
    expect(html.includes("Content-Security-Policy")).toBe(true);
    expect(html.includes("ve-ip-")).toBe(false);
  });

  test("a legacy Callout tone renders on the interactive renderer", async () => {
    const folder = await writePlan(FM + `<Callout id="c" title="Principle" tone="decision">Body</Callout>\n`);
    const { indexPath } = await renderPlanFolder(folder);
    const html = await readFile(indexPath, "utf8");
    expect(html.includes("ve-ip-callout--decision")).toBe(true);
    expect(html.includes("Content-Security-Policy")).toBe(false);
  });

  test("interactive parts mixed with a StatusBoard name both sides instead of an unknown-component error", async () => {
    const folder = await writePlan(FM + SUMMARY + `<StatusBoard label="Health">\nReady | 80% | [ok] On track | Note here\n</StatusBoard>\n`);
    let message = "";
    try { await renderPlanFolder(folder); } catch (error) { message = error instanceof Error ? error.message : String(error); }
    expect(message).toContain("mixes interactive-only parts (PlanSummary) with Poncho document parts (StatusBoard)");
  });

  test("interactive parts mixed with a chip pipe Table refuse instead of printing the chip literally", async () => {
    const folder = await writePlan(FM + SUMMARY + `<Table id="t" caption="State">\nName | State\nAlpha | [ok] On track\n</Table>\n`);
    let message = "";
    try { await renderPlanFolder(folder); } catch (error) { message = error instanceof Error ? error.message : String(error); }
    expect(message).toContain("mixes interactive-only parts (PlanSummary) with Poncho document parts (Table)");
  });

  test("a fenced ApprovalGate example stays literal beside a real approval gate", async () => {
    const folder = await writePlan(
      FM + "Before\n\n```mdx\n<ApprovalGate id=\"example\" />\n```\n\nAfter\n\n<ApprovalGate id=\"real\" />\n",
    );
    const { indexPath } = await renderPlanFolder(folder);
    const html = await readFile(indexPath, "utf8");
    expect([...html.matchAll(/<button[^>]*data-approve-plan[^>]*>/g)]).toHaveLength(1);
    expect([...html.matchAll(/data-block-type="ApprovalGate"/g)]).toHaveLength(1);
    expect(html.includes('id="example"')).toBe(false);
    expect(html.includes("&lt;ApprovalGate")).toBe(true);
    expect(html.includes("Before")).toBe(true);
    expect(html.includes("After")).toBe(true);
    expect(html.includes("ve-ip-")).toBe(true);
    expectPoncho(html, "real gate page");
  });

  test("an inline-code ApprovalGate mention stays literal beside a real interactive block", async () => {
    const folder = await writePlan(
      FM + "Use `<ApprovalGate id=\"mentioned\" />` like this.\n\n" + SUMMARY,
    );
    const { indexPath } = await renderPlanFolder(folder);
    const html = await readFile(indexPath, "utf8");
    expect([...html.matchAll(/data-block-type="ApprovalGate"/g)]).toHaveLength(0);
    expect(html.includes('id="mentioned"')).toBe(false);
    expect(html.includes("&lt;ApprovalGate")).toBe(true);
    expect(html.includes("Intro text.")).toBe(true);
  });

  const FENCE = "```";
  const JSON_TABS = "\n<Tabs id=\"t\">\nBefore\n{\"version\": 1}\n---\nAfter\nnew\n</Tabs>\n";
  const LEGACY_TABS = "\n<Tabs id=\"t\">\nBefore\nold\n---\nAfter\nnew\n</Tabs>\n";
  const LIVE_CONTROLS = /data-approve-plan|data-question|data-checklist|<form\b|<input\b|<textarea\b/;
  const approveButtons = (html: string) => [...html.matchAll(/<button[^>]*data-approve-plan[^>]*>/g)].length;

  const expectParseErrorPage = async (folder: string, file: string, line: number) => {
    const { indexPath, staticExportPath } = await renderPlanFolder(folder);
    for (const path of [indexPath, staticExportPath]) {
      const html = await readFile(path, "utf8");
      expect(approveButtons(html)).toBe(0);
      expect(html.match(LIVE_CONTROLS)?.[0] ?? "none").toBe("none");
      expect(html.includes("data-plan-parse-error")).toBe(true);
      expect(html.includes(`${file}, line ${line},`)).toBe(true);
    }
    await expect(readReviewSnapshot(folder)).rejects.toThrow(new RegExp(`${file.replace(".", "\\.")} line ${line}`));
    expect(await Bun.file(join(folder, "plan-state.json")).exists()).toBe(false);
  };
  const lineOf = (source: string, prefix: string) => source.split("\n").findIndex((text) => text.startsWith(prefix)) + 1;

  for (const [label, example, gap] of [
    ["self-closing example on the next line", "<ApprovalGate id=\"example\" />", "\n"],
    ["paired example on the next line", "<ApprovalGate id=\"example\">\nexample\n</ApprovalGate>", "\n"],
    ["self-closing example after a blank line", "<ApprovalGate id=\"example\" />", "\n\n"],
  ] as const) {
    test(`a fenced example next to a real gate gives one live gate (${label})`, async () => {
      const folder = await writePlan(FM + `<ApprovalGate id="real" />${gap}${FENCE}mdx\n${example}\n${FENCE}\n` + LEGACY_TABS);
      const { indexPath, staticExportPath } = await renderPlanFolder(folder);
      const html = await readFile(indexPath, "utf8");
      expect(html.includes("data-plan-parse-error")).toBe(false);
      expect(approveButtons(html)).toBe(1);
      expect([...html.matchAll(/data-block-type="ApprovalGate"/g)]).toHaveLength(1);
      expect(html.includes("&lt;ApprovalGate")).toBe(true);
      expect(approveButtons(await readFile(staticExportPath, "utf8"))).toBe(1);
    });
  }

  test("a legacy Tabs panel holding JSON gets the parse error page with a fix for JSON panels", async () => {
    const source = FM + `<ApprovalGate id="real" />\n${FENCE}mdx\n<ApprovalGate id="example" />\n${FENCE}\n` + JSON_TABS;
    const folder = await writePlan(source);
    await expectParseErrorPage(folder, "plan.mdx", lineOf(source, "{\"version\""));
    const html = await readFile(join(folder, "dist", "index.html"), "utf8");
    expect(html.includes("fenced code block")).toBe(true);
    expect(html.includes("JSON")).toBe(true);
  });

  for (const [label, prose, fence] of [
    ["inline Tabs open and a fence holding its close", "Use `<Tabs>` Settings {\"version\": 1}", "~~~mdx </Tabs>`"],
    ["inline Tabs open with the JSON on its own line", "Use `<Tabs>`\n\nSettings {\"version\": 1}", "~~~mdx </Tabs>`"],
    ["a fenced Tabs open and a fenced close", "~~~\n<Tabs>\n~~~\n\nSettings {\"version\": 1}", "~~~mdx </Tabs>`"],
  ] as const) {
    test(`a guessed part body never hides a fence: ${label}`, async () => {
      const source = FM + `<ApprovalGate id="real" />\n${prose}\n${fence}\n<ApprovalGate id="example" />\n~~~\n`;
      const folder = await writePlan(source);
      await expectParseErrorPage(folder, "plan.mdx", lineOf(source, "Settings") || lineOf(source, "Use"));
    });
  }

  test("a fenced JSON panel in legacy Tabs parses and shows the JSON without fence markers", async () => {
    const folder = await writePlan(FM + `<Tabs id="t">\nBefore\n${FENCE}json\n{"version": 1}\n${FENCE}\n---\nAfter\nnew\n</Tabs>\n`);
    const html = await readFile((await renderPlanFolder(folder)).indexPath, "utf8");
    expect(html.includes("data-plan-parse-error")).toBe(false);
    expect(html.includes("{&quot;version&quot;: 1}")).toBe(true);
    expect(html.includes(FENCE)).toBe(false);
  });

  test("a fenced body in AnnotatedCode keeps braces, exports and its own closing tag as code", async () => {
    const code = "export function f(): { ok: true } {\n  return \"</AnnotatedCode>\";\n}";
    const folder = await writePlan(FM + `<AnnotatedCode id="code" title="Sample">\n${FENCE}ts\n${code}\n${FENCE}\n</AnnotatedCode>\n`);
    const html = await readFile((await renderPlanFolder(folder)).indexPath, "utf8");
    expect(html.includes("data-plan-parse-error")).toBe(false);
    expect(html.includes("export function f(): { ok: true } {")).toBe(true);
    expect(html.includes("&lt;/AnnotatedCode&gt;")).toBe(true);
    expect(html.includes(FENCE)).toBe(false);
  });

  test("a guessed part body in canvas.mdx never hides a fence", async () => {
    const folder = await writePlan(FM + "<ApprovalGate id=\"real\" />\n");
    const canvas = FM + "Use `<Tabs>` Settings {\"version\": 1}\n~~~mdx </Tabs>`\n<ApprovalGate id=\"example\" />\n~~~\n";
    await Bun.write(join(folder, "canvas.mdx"), canvas);
    await expectParseErrorPage(folder, "canvas.mdx", lineOf(canvas, "Use"));
  });

  test("a rerender that stops parsing replaces both earlier exports with the error page", async () => {
    const folder = await writePlan(FM + "<ApprovalGate id=\"real\" />\n");
    const first = await renderPlanFolder(folder);
    expect(approveButtons(await readFile(first.indexPath, "utf8"))).toBe(1);
    const source = FM + "<ApprovalGate id=\"real\" />\n\nSee \\<ApprovalGate> for details.\n";
    await Bun.write(join(folder, "plan.mdx"), source);
    await expectParseErrorPage(folder, "plan.mdx", lineOf(source, "See"));
  });

  test("a fresh folder whose prose escapes a component tag gets the error page", async () => {
    const source = FM + "<ApprovalGate id=\"real\" />\n\nSee \\<ApprovalGate> for details.\n";
    await expectParseErrorPage(await writePlan(source), "plan.mdx", lineOf(source, "See"));
  });

  test("a plan that is not valid MDX outside its parts renders a parse error page with no live controls", async () => {
    const source = FM + "<ApprovalGate id=\"real\" />\n\nSettings {\"version\": 1}\n\n<Checklist id=\"ready\">\nschema | Schema reviewed\n</Checklist>\n";
    const folder = await writePlan(source);
    const { indexPath, staticExportPath } = await renderPlanFolder(folder);
    const line = source.split("\n").findIndex((text) => text.startsWith("Settings")) + 1;
    for (const path of [indexPath, staticExportPath]) {
      const html = await readFile(path, "utf8");
      expect(approveButtons(html)).toBe(0);
      expect(html.match(LIVE_CONTROLS)?.[0] ?? "none").toBe("none");
      expect(html.includes("data-plan-parse-error")).toBe(true);
      expect(html.includes("plan.mdx")).toBe(true);
      expect(html.includes(`line ${line}`)).toBe(true);
      expect(html.includes("Could not parse expression with acorn")).toBe(true);
      expect(html.includes("Fix the MDX")).toBe(true);
    }
    await expect(readReviewSnapshot(folder)).rejects.toThrow(/plan\.mdx line \d+/);
    expect(await Bun.file(join(folder, "plan-state.json")).exists()).toBe(false);
  });

  test("a fenced example right after a real gate in valid MDX renders exactly one approval button", async () => {
    const folder = await writePlan(
      FM + `Lead-in prose\n\n<ApprovalGate id="real" />\n${FENCE}mdx\n<ApprovalGate id="example" />\n${FENCE}\n\nWrap-up prose\n`,
    );
    const html = await readFile((await renderPlanFolder(folder)).indexPath, "utf8");
    expect(approveButtons(html)).toBe(1);
    expect(html.includes("&lt;ApprovalGate")).toBe(true);
    expect(html.includes("Lead-in prose")).toBe(true);
    expect(html.includes("Wrap-up prose")).toBe(true);
    expect(html.includes("data-plan-parse-error")).toBe(false);
  });

  test("a canvas that is not valid MDX fails closed with the canvas file named", async () => {
    const folder = await writePlan(FM + "<ApprovalGate id=\"real\" />\n");
    await Bun.write(join(folder, "canvas.mdx"), FM + "Settings {\"version\": 1}\n");
    const html = await readFile((await renderPlanFolder(folder)).indexPath, "utf8");
    expect(approveButtons(html)).toBe(0);
    expect(html.includes("canvas.mdx")).toBe(true);
  });

  test("plan and canvas with the same slug and intro prose get distinct prose ids and load review state", async () => {
    const folder = await writePlan(FM + "Plan intro prose.\n\n" + SUMMARY);
    await Bun.write(
      join(folder, "canvas.mdx"),
      FM + "Canvas intro prose.\n\n<Callout id=\"canvas-note\" tone=\"note\" title=\"Canvas\">Canvas body</Callout>\n",
    );
    const { indexPath } = await renderPlanFolder(folder);
    const html = await readFile(indexPath, "utf8");
    const ids = [...html.matchAll(/data-block-id="([^"]+)"/g)].map((match) => match[1]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(html.includes("Plan intro prose.")).toBe(true);
    expect(html.includes("Canvas intro prose.")).toBe(true);
    const snapshot = await readReviewSnapshot(folder);
    expect(snapshot.state.status).toBe("draft");
  });

  test("a legacy Tabs body without title or file: labels routes interactive by shape", async () => {
    const folder = await writePlan(FM + `<Tabs id="t">\nBefore\nold\n---\nAfter\nnew\n</Tabs>\n`);
    const { indexPath } = await renderPlanFolder(folder);
    const html = await readFile(indexPath, "utf8");
    expect(html.includes("ve-ip-")).toBe(true);
    expect(html.includes("Content-Security-Policy")).toBe(false);
    expect(html.includes("Before")).toBe(true);
    expect(html.includes("old")).toBe(true);
    expect(html.includes("After")).toBe(true);
    expect(html.includes("new")).toBe(true);
    expectPoncho(html, "legacy tabs page");
  });

  test("an uncaptioned legacy pipe Table routes interactive by shape", async () => {
    const folder = await writePlan(FM + `<Table id="t">\nName | State\nAlpha | Ready\n</Table>\n`);
    const { indexPath } = await renderPlanFolder(folder);
    const html = await readFile(indexPath, "utf8");
    expect(html.includes("ve-ip-")).toBe(true);
    expect(html.includes("Content-Security-Policy")).toBe(false);
    expect(html.includes("Alpha")).toBe(true);
    expect(html.includes("Ready")).toBe(true);
    expectPoncho(html, "legacy table page");
  });

  test("native Tabs with Tab children stay on the document renderer", async () => {
    const folder = await writePlan(FM + `<Tabs label="Ways"><Tab label="One">First.</Tab><Tab label="Two">Second.</Tab></Tabs>\n`);
    const { indexPath } = await renderPlanFolder(folder);
    const html = await readFile(indexPath, "utf8");
    expect(html.includes("Content-Security-Policy")).toBe(true);
    expect(html.includes("ve-ip-")).toBe(false);
    expect(html.includes("First.")).toBe(true);
  });

  test("a captioned Table stays on the document renderer", async () => {
    const folder = await writePlan(FM + `<Table caption="State">\nName | State\nAlpha | Ready\n</Table>\n`);
    const { indexPath } = await renderPlanFolder(folder);
    const html = await readFile(indexPath, "utf8");
    expect(html.includes("Content-Security-Policy")).toBe(true);
    expect(html.includes("ve-ip-")).toBe(false);
    expect(html.includes("Alpha")).toBe(true);
  });

  test("a StatusBoard on its own renders as a native document", async () => {
    const folder = await writePlan(FM + `<StatusBoard label="Health">\nReady | 80% | [ok] On track | Note here\n</StatusBoard>\n`);
    const { indexPath } = await renderPlanFolder(folder);
    const html = await readFile(indexPath, "utf8");
    expect(html.includes("Content-Security-Policy")).toBe(true);
    expect(html.includes("On track")).toBe(true);
    expect(html.includes("ve-ip-")).toBe(false);
  });
});

function expectAccentOverride(html: string, label: string) {
  expect(`${label} ${(html.split("--accent: #c0ffee").length - 1) >= 2}`).toBe(`${label} true`);
  const style = html.match(/<style>([^<]*--accent: #c0ffee[^<]*)<\/style>/)?.[1]
    ?? html.match(/<style>([^<]*--accent:#c0ffee[^<]*)<\/style>/)?.[1];
  expect(`${label} ${style !== undefined}`).toBe(`${label} true`);
  if (!style) return;
  const digest = `'sha256-${Buffer.from(new Bun.CryptoHasher("sha256").update(style).digest()).toString("base64")}'`;
  expect(`${label} ${html.includes(digest)}`).toBe(`${label} true`);
}

describe("the resolved DESIGN.md primary maps onto the consumed --accent token on both routes", () => {
  test("project primary reaches --accent, in both themes and under CSP, on interactive and document pages", async () => {
    const project = join(dir, `design-project-${Math.random().toString(36).slice(2)}`);
    const home = join(dir, `design-home-${Math.random().toString(36).slice(2)}`);
    await Bun.write(join(project, "DESIGN.md"), `---\nname: override\ncolors:\n  primary: "#c0ffee"\n---\n`);
    await Bun.write(join(home, ".agents/DESIGN.md"), `---\nname: old global\ncolors:\n  primary: "#0ad6ff"\n---\n`);
    const render = (folder: string) => Bun.spawnSync(["bun", join(tool, "runtime-entry.ts"), "render", folder], {
      cwd: project,
      env: { ...process.env, HOME: home },
    });

    const interactive = join(dir, `design-interactive-${Math.random().toString(36).slice(2)}`);
    await Bun.write(join(interactive, "plan.mdx"), `---\ntitle: Routed\nkind: plan\nslug: routed\n---\n\n<PlanSummary id="summary" status="Draft" title="Routed">Intro text.</PlanSummary>\n`);
    expect(render(interactive).exitCode).toBe(0);
    for (const file of ["index.html", "static-export.html"]) {
      const html = await readFile(join(interactive, "dist", file), "utf8");
      expect(html.includes("--primary: #c0ffee")).toBe(true);
      expect(html.split("--accent: #c0ffee").length - 1).toBeGreaterThanOrEqual(2);
      expect(html.includes("#0ad6ff")).toBe(false);
    }

    const document = join(dir, `design-document-${Math.random().toString(36).slice(2)}`);
    await Bun.write(join(document, "plan.mdx"), `---\ntitle: Routed\nkind: plan\nslug: routed\n---\n\n# Routed\n\nHello\n`);
    expect(render(document).exitCode).toBe(0);
    for (const file of ["index.html", "static-export.html"]) {
      const html = await readFile(join(document, "dist", file), "utf8");
      expectAccentOverride(html, `document ${file}`);
      expect(html.includes("#0ad6ff")).toBe(false);
    }
  });
});
