import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, readFile, rm, writeFile, symlink, link } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { renderPlanFolder } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/render";
import { renderPageFile } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/render-page";
import { loadPlanFolderFromSources } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/mdx-loader";

const frontmatter = (slug = "repro") => `---\ntitle: Repro\nkind: plan\nslug: ${slug}\n---\n`;
const scratch = process.env.EMPRYO_TMP || tmpdir();
if (!scratch) throw new Error("EMPRYO_TMP is required for temporary render fixtures");
let root: string;
let counter = 0;

beforeAll(async () => {
  root = await mkdtemp(join(scratch, "muse-mdx-loader-regressions-"));
});
afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

async function renderSource(source: string, canvas?: string, manifest?: string) {
  const dir = join(root, `case-${++counter}`);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, "plan.mdx"), source);
  if (canvas !== undefined) await writeFile(join(dir, "canvas.mdx"), canvas);
  if (manifest !== undefined) await writeFile(join(dir, "visual-explainer.json"), manifest);
  return renderPlanFolder(dir);
}

describe("Poncho renderer handles strict MDX edge cases", () => {
  test("raw code close retries do not swallow following unsupported components or controls", async () => {
    const source = frontmatter() + `<AnnotatedCode id="first" language="tsx">\nconst first = 1;\n</AnnotatedCode>\n\n<Callout id="outer"><Tabs id="inner">Panel</Tabs></Callout>\n<ApprovalGate id="real" />\n\n<AnnotatedCode id="last" language="tsx">\nconst last = 2;\n</AnnotatedCode>\n`;
    const result = await renderSource(source);
    const html = await readFile(result.indexPath, "utf8");
    expect(result.parseError).toBeDefined();
    expect(html).toContain("data-plan-parse-error");
    expect(html).toContain("nested 'Tabs' inside 'Callout'");
    expect(html).not.toMatch(/<button[^>]*data-approve-plan/);
  });

  test("inline component examples inside a non-raw component stay literal", async () => {
    const source = frontmatter() + `<Callout id="c">Use \`<ApprovalGate />\` here.</Callout>\n\n<ApprovalGate id="real" />\n`;
    const result = await renderSource(source);
    const html = await readFile(result.indexPath, "utf8");
    expect(result.parseError).toBeUndefined();
    expect(html).toContain("&lt;ApprovalGate");
    expect([...html.matchAll(/<button[^>]*data-approve-plan/g)]).toHaveLength(1);
  });

  test("generated prose IDs satisfy the renderer's HTML ID grammar", async () => {
    const source = frontmatter("2026-launch") + `Intro prose.\n\n<ApprovalGate id="real" />\n`;
    const result = await renderSource(source);
    const html = await readFile(result.indexPath, "utf8");
    expect(result.parseError).toBeUndefined();
    expect(html).toContain("Intro prose.");
    expect(html).toContain('data-block-type="ApprovalGate"');
  });
});


describe("renderer-owned IDs stay distinct from generated prose IDs", () => {
  test("a whitespace-padded raw closing tag does not swallow a following approval control", async () => {
    const source = frontmatter() + `<AnnotatedCode id="a" language="tsx">first</AnnotatedCode >\n<ApprovalGate id="real" />\n<AnnotatedCode id="b" language="tsx">last</AnnotatedCode>\n`;
    const result = await renderSource(source);
    const html = await readFile(result.indexPath, "utf8");
    expect(result.parseError).toBeUndefined();
    expect([...html.matchAll(/<button[^>]*data-approve-plan/g)]).toHaveLength(1);
  });

  test("generated prose IDs avoid renderer-owned diagram IDs", async () => {
    const source = frontmatter("ve-mermaid") + `Intro prose.\n\n<ArchitectureDiagram id="prose-1">graph TD; A-->B</ArchitectureDiagram>\n`;
    const result = await renderSource(source);
    const html = await readFile(result.indexPath, "utf8");
    expect(result.parseError).toBeUndefined();
    expect(html).toContain("Intro prose.");
    expect(html).toContain("data-block-type=\"ArchitectureDiagram\"");
  });
});


describe("raw HTML and whitespace remain valid MDX", () => {
  test("whitespace after the closing slash does not skip the actual raw-body boundary", async () => {
    const source = frontmatter() + `<AnnotatedCode id="a" language="tsx">first</ AnnotatedCode>\n<ApprovalGate id="real" />\n<AnnotatedCode id="b" language="tsx">last</AnnotatedCode>\n`;
    const result = await renderSource(source);
    const html = await readFile(result.indexPath, "utf8");
    expect(result.parseError).toBeUndefined();
    expect([...html.matchAll(/<button[^>]*data-approve-plan/g)]).toHaveLength(1);
  });

  test("prose IDs avoid IDs inside a Wireframe HTML fragment", async () => {
    const source = frontmatter("demo") + `Intro prose.\n\n<Wireframe id="w"><div id="demo-prose-1">Preview</div></Wireframe>\n`;
    const result = await renderSource(source);
    const html = await readFile(result.indexPath, "utf8");
    expect(result.parseError).toBeUndefined();
    expect(html).toContain('data-block-id="demo-prose-2"');
    expect(html).toContain('id="demo-prose-1"');
  });
});


describe("remaining raw MDX boundary cases", () => {
  test("whitespace after a raw closing slash is accepted", async () => {
    const source = frontmatter() + `<AnnotatedCode id="a" language="tsx">first</ AnnotatedCode>\n<ApprovalGate id="real" />\n<AnnotatedCode id="b" language="tsx">last</AnnotatedCode>\n`;
    const result = await renderSource(source);
    const html = await readFile(result.indexPath, "utf8");
    expect(result.parseError).toBeUndefined();
    expect([...html.matchAll(/<button[^>]*data-approve-plan/g)]).toHaveLength(1);
  });

  test("prose IDs avoid IDs in StateGallery fragments", async () => {
    const source = frontmatter("demo") + `Intro prose.\n\n<StateGallery id="s"><div id="demo-prose-1">Preview</div></StateGallery>\n`;
    const result = await renderSource(source);
    const html = await readFile(result.indexPath, "utf8");
    expect(result.parseError).toBeUndefined();
    expect(html).toContain('data-block-id="demo-prose-2"');
    expect(html).toContain('id="demo-prose-1"');
  });
});


describe("raw closing tags follow the MDX structure", () => {
  test("closing-tag text inside a quoted JSX attribute stays in the raw body", async () => {
    const source = frontmatter() + `<AnnotatedCode id="a"><span title="</AnnotatedCode>" /></AnnotatedCode>\n`;
    const result = await renderSource(source);
    const html = await readFile(result.indexPath, "utf8");
    expect(result.parseError).toBeUndefined();
    expect(html).toContain("&lt;/AnnotatedCode&gt;");
  });
});


describe("Unicode raw whitespace and declarative template IDs", () => {
  test("nonbreaking whitespace after a closing slash does not swallow controls", async () => {
    const source = frontmatter() + `<AnnotatedCode id="a" language="tsx">first</\u00a0AnnotatedCode>\n<ApprovalGate id="real" />\n<AnnotatedCode id="b" language="tsx">last</AnnotatedCode>\n`;
    const result = await renderSource(source);
    const html = await readFile(result.indexPath, "utf8");
    expect(result.parseError).toBeUndefined();
    expect([...html.matchAll(/<button[^>]*data-approve-plan/g)]).toHaveLength(1);
  });

  test("IDs on declarative templates remain reserved when their host cannot attach a shadow root", async () => {
    const source = frontmatter("demo") + `Intro prose.\n\n<Wireframe id="w"><button><template shadowrootmode="open" id="demo-prose-1"></template></button></Wireframe>\n`;
    const result = await renderSource(source);
    const html = await readFile(result.indexPath, "utf8");
    expect(result.parseError).toBeUndefined();
    expect(html).toContain('data-block-id="demo-prose-2"');
    expect(html).toContain('id="demo-prose-1"');
  });
});


describe("renderer routing and explorer IDs ignore opaque body content", () => {
  test("a raw AnnotatedCode example does not switch renderer based on its literal child tags", async () => {
    const source = frontmatter() + `<AnnotatedCode id="example" language="tsx"><StatusBoard label="Health" /></AnnotatedCode>\n`;
    const result = await renderSource(source);
    const html = await readFile(result.indexPath, "utf8");
    expect(result.parseError).toBeUndefined();
    expect(html).toContain("&lt;StatusBoard");
  });

  test("styleguide prose IDs reserve the explorer heading across a plan and canvas", async () => {
    const source = `---\ntitle: Explorer\nkind: styleguide\nslug: component-explorer\n---\nIntro prose.\n`;
    const canvas = `---\ntitle: Canvas\nkind: styleguide\nslug: canvas\n---\nCanvas prose.\n`;
    const result = await renderSource(source, canvas);
    const html = await readFile(result.indexPath, "utf8");
    expect(result.parseError).toBeUndefined();
    expect(html).toContain('id="component-explorer-title"');
    expect(html).toContain('data-block-id="component-explorer-prose-1"');
    expect(html).toContain("Canvas prose.");
  });
});


describe("legacy raw component bodies stay opaque to renderer routing", () => {
  test("legacy Tabs do not route based on literal nested document components", async () => {
    const source = frontmatter() + `<Tabs id="legacy" title="Legacy"><StatusBoard label="Health">Ready | 80% | [ok] On track | Note</StatusBoard></Tabs>\n<ApprovalGate id="real" />\n`;
    const result = await renderSource(source);
    const html = await readFile(result.indexPath, "utf8");
    expect(result.parseError).toBeUndefined();
    expect(html).toContain("&lt;StatusBoard");
    expect([...html.matchAll(/<button[^>]*data-approve-plan/g)]).toHaveLength(1);
  });
});


describe("styleguide IDs respect manifest overrides", () => {
  test("a manifest-selected styleguide reserves the component explorer heading", async () => {
    const source = frontmatter("component-explorer") + "Intro prose.\n";
    const result = await renderSource(source, undefined, JSON.stringify({ kind: "styleguide" }));
    const html = await readFile(result.indexPath, "utf8");
    expect(result.parseError).toBeUndefined();
    expect(html).toContain('id="component-explorer-title"');
    expect(html).toContain('data-block-id="component-explorer-prose-1"');
  });
});


describe("native component children still participate in renderer routing", () => {
  test("a legacy ApprovalGate inside native Tabs remains a mixed-renderer error", async () => {
    const source = frontmatter() + `<Tabs label="Ways"><Tab label="One"><ApprovalGate id="gate" /></Tab></Tabs>\n`;
    await expect(renderSource(source)).rejects.toThrow(/plan mixes interactive-only parts \(ApprovalGate\) with Poncho document parts \(Tab\)/);
  });
});


describe("parse-error exports stay inside the plan root", () => {
  const invalidSource = frontmatter() + `<ApprovalGate id="unfinished">\n`;

  test("a symlinked dist directory is rejected before writing outside the plan", async () => {
    const planDir = join(root, `symlink-dir-${++counter}`);
    const outside = join(root, `outside-dir-${counter}`);
    await mkdir(planDir, { recursive: true });
    await mkdir(outside, { recursive: true });
    await writeFile(join(outside, "index.html"), "outside index");
    await writeFile(join(outside, "static-export.html"), "outside export");
    await writeFile(join(planDir, "plan.mdx"), invalidSource);
    await symlink(outside, join(planDir, "dist"), "dir");

    await expect(renderPlanFolder(planDir)).rejects.toThrow(/symlink|symbolic link/i);
    expect(await readFile(join(outside, "index.html"), "utf8")).toBe("outside index");
    expect(await readFile(join(outside, "static-export.html"), "utf8")).toBe("outside export");
  });

  for (const name of ["index.html", "static-export.html"]) {
    test(`a symlinked ${name} is rejected before writing through it`, async () => {
      const planDir = join(root, `symlink-file-${++counter}`);
      const dist = join(planDir, "dist");
      const outside = join(root, `outside-${name}-${counter}.html`);
      await mkdir(dist, { recursive: true });
      await writeFile(outside, "outside file");
      await writeFile(join(dist, name === "index.html" ? "static-export.html" : "index.html"), "local file");
      await writeFile(join(planDir, "plan.mdx"), invalidSource);
      await symlink(outside, join(dist, name));

      await expect(renderPlanFolder(planDir)).rejects.toThrow(/symlink|symbolic link/i);
      expect(await readFile(outside, "utf8")).toBe("outside file");
    });
  }
});


test("parse-error writes replace hard links without modifying the other link", async () => {
  const planDir = join(root, `hardlink-${++counter}`);
  const dist = join(planDir, "dist");
  const outside = join(root, `outside-hardlink-${counter}.html`);
  await mkdir(dist, { recursive: true });
  await writeFile(outside, "outside file");
  await link(outside, join(dist, "index.html"));
  await writeFile(join(dist, "static-export.html"), "local export");
  await writeFile(join(planDir, "plan.mdx"), frontmatter() + `<ApprovalGate id="unfinished">\n`);

  const result = await renderPlanFolder(planDir);
  expect(result.parseError).toBeDefined();
  expect(await readFile(outside, "utf8")).toBe("outside file");
  expect(await readFile(join(dist, "index.html"), "utf8")).toContain("data-plan-parse-error");
});


describe("legacy body shapes retain their interactive renderer", () => {
  test("an untitled FileTree without native entries uses the legacy body renderer", async () => {
    const source = frontmatter() + `<FileTree id="files">src/app.ts\nsrc/index.ts</FileTree>\n`;
    const result = await renderSource(source);
    const html = await readFile(result.indexPath, "utf8");
    expect(result.parseError).toBeUndefined();
    expect(html).toContain("ve-ip-file-tree");
    expect(html).toContain("src/app.ts");
  });

  test("raw JSX children inside body-form FileTree do not create a mixed route", async () => {
    const source = frontmatter() + `<FileTree id="files"><StatusBoard label="Health">Ready | 80% | [ok] On track | Note</StatusBoard></FileTree>\n<ApprovalGate id="real" />\n`;
    const result = await renderSource(source);
    const html = await readFile(result.indexPath, "utf8");
    expect(result.parseError).toBeUndefined();
    expect(html).toContain("&lt;StatusBoard");
    expect([...html.matchAll(/<button[^>]*data-approve-plan/g)]).toHaveLength(1);
  });

  test("fenced pipe rows in an uncaptioned legacy Table select the interactive renderer", async () => {
    const source = frontmatter() + `<Table id="state">\n\`\`\`text\nName | State\n[ok] Ready | Alpha\n\`\`\`\n</Table>\n`;
    const result = await renderSource(source);
    const html = await readFile(result.indexPath, "utf8");
    expect(result.parseError).toBeUndefined();
    expect(html).toContain("ve-ip-card");
    expect(html).toContain("Alpha");
    expect(html).toContain("Ready");
  });
});


test("explicit Poncho rendering replaces stale output after an MDX parse error", async () => {
  const planDir = join(root, `poncho-error-${++counter}`);
  await mkdir(planDir, { recursive: true });
  const planPath = join(planDir, "plan.mdx");
  await writeFile(planPath, frontmatter() + `# First version\n\n<Callout tone="note">Valid body.</Callout>\n`);
  const first = await renderPageFile(planDir);
  expect(await readFile(first.indexPath, "utf8")).toContain("First version");

  await writeFile(planPath, frontmatter() + `<Callout tone="note">Unclosed body\n`);
  const failed = await renderPageFile(planDir) as { indexPath: string; staticExportPath: string; parseError?: Error };
  expect(failed.parseError).toBeDefined();
  for (const path of [failed.indexPath, failed.staticExportPath]) {
    const html = await readFile(path, "utf8");
    expect(html).toContain("data-plan-parse-error");
      expect(html).toContain("plan.mdx, line 6, column 1");
    expect(html).not.toContain("First version");
    expect(html).not.toMatch(/<button[^>]*data-approve-plan/);
  }
});


test("component explorer source preserves fenced raw-body syntax for Copy MDX", async () => {
  const source = `---\ntitle: Examples\nkind: styleguide\nslug: examples\n---\n<AnnotatedCode id="code" file="example.ts">\n\`\`\`ts\nconst value = "$$ $& {{CONTENT}}";\n\`\`\`\n</AnnotatedCode>\n`;
    const result = await renderSource(source);
  const html = await readFile(result.indexPath, "utf8");
  expect(result.parseError).toBeUndefined();
  expect(html).toContain("data-mdx-source");
  expect(html).toContain("```ts");
  expect(html).toContain("const value = &quot;$$ $&amp; {{CONTENT}}&quot;;");
});


test("Poncho parse errors clear manifest-selected stale exports", async () => {
  const planDir = join(root, `poncho-custom-dist-${++counter}`);
  const customDist = join(planDir, "custom-dist");
  await mkdir(customDist, { recursive: true });
  await writeFile(join(planDir, "visual-explainer.json"), JSON.stringify({ dist: "custom-dist" }));
  await writeFile(join(customDist, "index.html"), '<button data-approve-plan>Old approval</button>');
  await writeFile(join(customDist, "static-export.html"), "old static page");
  await writeFile(join(planDir, "plan.mdx"), frontmatter() + `<Callout tone="note">Unclosed body\n`);

  const result = await renderPageFile(planDir);
  expect(result.parseError).toBeDefined();
  for (const path of [join(customDist, "index.html"), join(customDist, "static-export.html")]) {
    const html = await readFile(path, "utf8");
    expect(html).toContain("data-plan-parse-error");
    expect(html).not.toContain("Old approval");
  }
});


test("a supported component remains live when MDX allows whitespace after its opening angle", async () => {
  const source = frontmatter() + `<\u00a0ApprovalGate id="gate" />\n`;
  const result = await renderSource(source);
  const html = await readFile(result.indexPath, "utf8");
  expect(result.parseError).toBeUndefined();
  expect([...html.matchAll(/<button[^>]*data-approve-plan/g)]).toHaveLength(1);
});


test("many raw components scan iteratively without losing block order", async () => {
  const count = 2_000;
  const parts = Array.from({ length: count }, (_, index) => `<AnnotatedCode id="code-${index}">line-${index}</AnnotatedCode>`).join("\n");
  const loaded = await loadPlanFolderFromSources(root, { plan: frontmatter() + parts });
  expect(loaded.plan.blocks).toHaveLength(count);
  expect(loaded.plan.blocks[0]?.id).toBe("code-0");
  expect(loaded.plan.blocks.at(-1)?.id).toBe(`code-${count - 1}`);
});


test("Poncho component validation errors report source lines after frontmatter", async () => {
  const source = frontmatter() + `# Intro\n\n<StatusChip tone="loud" label="Bad tone" />\n`;
  const result = await renderSource(source);
  const html = await readFile(result.indexPath, "utf8");
  expect(result.parseError?.line).toBe(8);
  expect(result.parseError?.column).toBe(1);
  expect(html).toContain("plan.mdx, line 8, column 1");
});
