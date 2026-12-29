import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { cp, link, mkdtemp, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { renderPageFile } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/render-page.ts";
import { PART_USAGE, RETIRED_PARTS } from "../plugins/Muse/components/retired.ts";
import { registry } from "../plugins/Muse/components/registry.generated.ts";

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

describe("Poncho is the only look", () => {
  for (const name of ["minimal-plan", "recap-with-diff"]) {
    test(`fixture: ${name}`, async () => {
      const { indexPath, staticExportPath, parseError } = await renderPageFile(await copyFixture(name));
      expect(parseError).toBeUndefined();
      expect(await readFile(indexPath, "utf8")).toContain('href="design/patterns/tokens.css"');
      expectPoncho(await readFile(staticExportPath, "utf8"), "static-export.html");
    });
  }

  test("the installed runtime renders and has no serve command", async () => {
    const planDir = await copyFixture("minimal-plan");
    const run = (...args: string[]) => Bun.spawnSync(["bun", join(tool, "runtime.mjs"), ...args], { cwd: root });
    expect(run("render", planDir).exitCode).toBe(0);
    expectPoncho(await readFile(join(planDir, "dist/static-export.html"), "utf8"), "runtime");
    const serve = run("serve", planDir);
    expect(serve.exitCode).not.toBe(0);
    expect(serve.stderr.toString()).toContain("muse open <file.md|file.mdx|folder>");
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

let count = 0;
async function writePlan(source: string, files: Record<string, string> = {}): Promise<string> {
  const folder = join(dir, `plan-${++count}`);
  for (const [name, text] of Object.entries({ "plan.mdx": source, ...files })) await Bun.write(join(folder, name), text);
  return folder;
}

async function failure(folder: string) {
  const { indexPath, staticExportPath, parseError } = await renderPageFile(folder);
  expect(parseError).toBeDefined();
  for (const path of [indexPath, staticExportPath]) {
    const html = await readFile(path, "utf8");
    expect(html).toContain("data-plan-parse-error");
    expect(html).not.toMatch(/<(?:button|input|textarea)/);
  }
  return parseError!;
}

describe("plans from the first renderer stop with the replacement", () => {
  for (const [name, fix] of Object.entries(RETIRED_PARTS)) {
    test(`<${name}>`, async () => {
      const error = await failure(await writePlan(`---\ntitle: Old\n---\n\nIntro.\n\n<${name} id="old" title="Old">\nBody\n</${name}>\n`));
      expect(error).toMatchObject({ line: 7, column: 1 });
      expect(error.message).toContain(`<${name}> was removed. ${fix}`);
    });
  }

  const oldForms: Record<string, string> = {
    Approve: '<Approve id="a" title="Approve">Confirm.</Approve>',
    Ask: '<Ask id="q" title="Q">\nowner | Who? | freeform | required\n</Ask>',
    Callout: '<Callout id="c" title="C" tone="decision">Text.</Callout>',
    Checklist: '<Checklist id="c" title="C">\na | Done\n</Checklist>',
    DecisionMatrix: '<DecisionMatrix id="d" title="D">\nUse MDX | Portable | accepted\n</DecisionMatrix>',
    FileTree: '<FileTree id="f" title="F">\nplan.mdx\n</FileTree>',
    PlanSummary: '<PlanSummary id="s" title="S" status="Draft">Text.</PlanSummary>',
    RiskRegister: '<RiskRegister id="r" title="R">\nDelay | Backup | high\n</RiskRegister>',
    Table: '<Table id="t" title="T">\nA | B\n1 | 2\n</Table>',
    Tabs: '<Tabs id="t" title="T">\nBefore\n</Tabs>',
    Wireframe: '<Wireframe id="w" title="W"><p>Old</p></Wireframe>',
  };

  test("every part that changed its form has a case, and every named part exists", () => {
    expect(Object.keys(oldForms).sort()).toEqual(Object.keys(PART_USAGE).sort());
    expect(Object.keys(PART_USAGE).filter((name) => !(name in registry))).toEqual([]);
    expect(Object.keys(RETIRED_PARTS).filter((name) => name in registry)).toEqual([]);
  });

  for (const [name, source] of Object.entries(oldForms)) {
    test(`the old form of <${name}>`, async () => {
      const error = await failure(await writePlan(source + "\n"));
      expect(error.message).toContain(`Write it as ${PART_USAGE[name]}.`);
    });
  }

  for (const [file, text] of [["canvas.mdx", "# Canvas\n"], ["visual-explainer.json", "{}"]] as const) {
    for (const plan of ["plan.mdx", "plan.md"]) {
      test(`${file} next to ${plan}`, async () => {
        const folder = await writePlan("# Plan\n", { [file]: text });
        if (plan === "plan.md") await rename(join(folder, "plan.mdx"), join(folder, plan));
        const error = await failure(folder);
        expect(error.file).toBe(file);
        expect(error.message).toContain("is no longer read");
        const open = Bun.spawnSync(["bun", join(tool, "runtime-entry.ts"), "open", folder, "--no-open", "--timeout", "2"]);
        expect(open.exitCode).not.toBe(0);
        expect(open.stderr.toString()).toContain(`${file} is no longer read`);
      });
    }
  }

  test("a mention in code is not a part", async () => {
    const { parseError, indexPath } = await renderPageFile(await writePlan("Use `<ApprovalGate>` before:\n\n```mdx\n<QuestionForm id=\"q\" />\n```\n"));
    expect(parseError).toBeUndefined();
    expect(await readFile(indexPath, "utf8")).toContain("&lt;QuestionForm");
  });
});

describe("a plan that does not parse", () => {
  test("replaces an earlier page and names the line, counted from the top of the file", async () => {
    const folder = await writePlan("---\ntitle: P\n---\n\n# First version\n");
    const first = await renderPageFile(folder);
    expect(await readFile(first.indexPath, "utf8")).toContain("First version");
    await writeFile(join(folder, "plan.mdx"), '---\ntitle: P\n---\n\n<Callout tone="note">Unclosed\n');
    expect(await failure(folder)).toMatchObject({ line: 5, column: 1 });
    expect(await readFile(first.indexPath, "utf8")).not.toContain("First version");
  });

  test("breaks a hard link instead of writing through it", async () => {
    const folder = await writePlan("<Ask>\n");
    const outside = join(dir, `outside-${count}.html`);
    await writeFile(outside, "outside");
    await Bun.write(join(folder, "dist/static-export.html"), "old");
    await link(outside, join(folder, "dist/index.html"));
    await failure(folder);
    expect(await readFile(outside, "utf8")).toBe("outside");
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

describe("the resolved DESIGN.md primary maps onto the consumed --accent token", () => {
  test("project primary reaches --accent, in both themes and under CSP", async () => {
    const project = join(dir, `design-project-${Math.random().toString(36).slice(2)}`);
    const home = join(dir, `design-home-${Math.random().toString(36).slice(2)}`);
    await Bun.write(join(project, "DESIGN.md"), `---\nname: override\ncolors:\n  primary: "#c0ffee"\n---\n`);
    await Bun.write(join(home, ".agents/DESIGN.md"), `---\nname: old global\ncolors:\n  primary: "#0ad6ff"\n---\n`);
    const render = (folder: string) => Bun.spawnSync(["bun", join(tool, "runtime-entry.ts"), "render", folder], {
      cwd: project,
      env: { ...process.env, HOME: home },
    });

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
