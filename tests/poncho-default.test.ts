import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { cp, mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { renderPlanFolder } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/render.ts";
import { servePlan } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/server.ts";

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
