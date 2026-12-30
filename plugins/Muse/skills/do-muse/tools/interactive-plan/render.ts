import { renderReview, reviewStyles } from "./review-render";
import { lstat, mkdir, readdir, readFile, realpath, rename, rm, stat, writeFile } from "node:fs/promises";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

import { randomUUID } from "node:crypto";
import { copyFontAssets, FONT_ASSETS, fontFaceCss, mermaidRuntimeScript, readFontNotices } from "./assets";
import { interactivePlanClientScript, staticPlanClientScript } from "./client";
import { escapeHtml, renderBlocks } from "./components";
import { loadDesignColors, type DesignResolveOptions } from "./design";
import { confinedRelativePath, loadPlanFolderFromSources, PlanParseError, type LoadedPlanFolder } from "./mdx-loader";
import { collectHtmlIds, validateRenderedHtmlIds } from "./schema";
import { getRendererOwnedIdsByRole, MDX_COMPONENT_META, MDX_COMPONENT_NAMES } from "./shared";

const defaultShell = `<!DOCTYPE html>
<html lang="en" data-theme="light">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>{{TITLE}}</title>
<style>{{FONTS}}</style>
<style>{{STYLE}}</style>
</head>
<body data-review-status="draft" data-review-authority="{{REVIEW_AUTHORITY}}">
  <aside class="ve-ip-nav"><strong>{{KIND}}</strong>{{NAV}}</aside>
  <div class="ve-ip-chrome" aria-label="Display settings"><span>Theme</span><button type="button" class="ve-ip-theme-toggle" data-theme-toggle aria-pressed="false"><span data-theme-toggle-label>Light</span></button></div>
  <main class="ve-ip-main">
    <header class="ve-ip-page-header"><p class="ve-ip-kicker">Muse interactive {{KIND}}</p><h1>{{TITLE}}</h1><p>{{SUBTITLE}}</p></header>
    {{EXPLORER}}
    {{REVIEW_SYNC}}
    {{CONTENT}}
  </main>
{{MERMAID}}
<script type="module">{{CLIENT}}</script>
</body>
</html>`;


async function readShellTemplate(): Promise<string> {
  try {
    return await readFile("plugins/Muse/skills/do-muse/templates/interactive-plan-shell.html", "utf8");
  } catch {
    return defaultShell;
  }
}

function componentExplorerFor(plan: LoadedPlanFolder): string {
  if (plan.manifest.kind !== "styleguide") return "";
  const categories = Array.from(new Set(MDX_COMPONENT_NAMES.map((name) => MDX_COMPONENT_META[name].category)));
  const filters = [
    `<button type="button" data-component-filter="" aria-pressed="true">All</button>`,
    ...categories.map((category) => `<button type="button" data-component-filter="${escapeHtml(category)}" aria-pressed="false">${escapeHtml(category)}</button>`),
  ].join("");
  const exampleCount = plan.plan.blocks.length;
  const uniqueCount = new Set(plan.plan.blocks.map((block) => block.type)).size;
  const countLabel = `${exampleCount} ${exampleCount === 1 ? "example" : "examples"} · ${uniqueCount} unique of canonical ${MDX_COMPONENT_NAMES.length}`;
  return `<section class="ve-ip-explorer" data-component-explorer data-component-example-count="${exampleCount}" data-component-count="${uniqueCount}" data-component-canonical-count="${MDX_COMPONENT_NAMES.length}" aria-labelledby="component-explorer-title"><div class="ve-ip-explorer-intro"><div><p class="ve-ip-label">Component reference</p><h2 id="component-explorer-title">Catalog</h2><p>Browse ${countLabel}. Search by component name or purpose, filter by family, inspect the rendered result, then copy the exact MDX source.</p></div><label class="ve-ip-search"><span>Search components</span><input type="search" data-component-search placeholder="Try “diagram”, “risk”, or “review”" autocomplete="off" /></label></div><div class="ve-ip-filter-row" role="group" aria-label="Component families">${filters}</div><p class="ve-ip-results" data-component-results aria-live="polite">${countLabel}</p></section>`;
}

function navFor(plan: LoadedPlanFolder): string {
  return plan.plan.blocks.map((block) => {
    const label = plan.manifest.kind === "styleguide" ? block.type : block.props.title ?? block.type;
    return `<a href="#${escapeHtml(block.id)}">${escapeHtml(label)}</a>`;
  }).join("");
}

async function renderFontNotices(): Promise<string> {
  const notices = await readFontNotices();
  const entries = notices.map((notice) => {
    const assets = notice.assets.map((asset) => `<li><code>${escapeHtml(asset)}</code></li>`).join("");
    return `<article><h3>${escapeHtml(notice.package)} ${escapeHtml(notice.version)}</h3><p>Embedded assets:</p><ul>${assets}</ul><pre class="code-block">${escapeHtml(notice.text)}</pre></article>`;
  }).join("");
  return `<details class="ve-ip-block ve-ip-card ve-ip-third-party-notices"><summary>Third-party font notices</summary><div class="ve-ip-third-party-notices__body"><p>Copyright notices and SIL Open Font License 1.1 terms for fonts embedded in this portable file.</p>${entries}</div></details>`;
}

function hasDiagram(plan: LoadedPlanFolder): boolean {
  return [plan.plan, plan.canvas].some((source) =>
    source && [...source.blocks, ...(source.reviewBlocks ?? [])].some((block) => block.type === "ArchitectureDiagram"));
}

export async function renderPlanHtml(
  plan: LoadedPlanFolder,
  staticMode = false,
  shell?: string,
  design?: DesignResolveOptions,
): Promise<string> {
  const template = shell ?? (await readShellTemplate());
  const colors = await loadDesignColors(design);
  const designDir = join(import.meta.dir, "../../../../design");
  const [tokens, review] = await Promise.all(["patterns/tokens.css", "review.css"].map((file) => readFile(join(designDir, file), "utf8")));
  const themedStyle = `${plan.plan.review || plan.canvas?.review ? reviewStyles : ""}${tokens}\n${review}\n:root { --primary: ${colors.primary}; --accent: ${colors.primary}; }\n:root[data-theme="dark"] { --primary: ${colors.primary}; --accent: ${colors.primary}; }`;
  const componentExplorer = plan.manifest.kind === "styleguide";
  const fonts = await fontFaceCss(staticMode);
  const reviewSync = staticMode
    ? ""
    : `<section class="ve-ip-review-sync" data-review-sync aria-live="polite"><strong data-review-sync-title>Loading saved review…</strong><span data-review-sync-detail>Review controls unlock after server state and comments load.</span><button type="button" data-review-retry hidden>Retry</button></section>`;
  const shellSlots: Record<string, string> = {
    TITLE: escapeHtml(plan.manifest.title),
    KIND: escapeHtml(plan.manifest.kind),
    SUBTITLE: componentExplorer ? "A human-facing reference for every renderer-owned MDX component." : staticMode ? "Static export. Interactive persistence requires the local review bridge." : "Local interactive review surface.",
    REVIEW_AUTHORITY: staticMode ? "static" : "loading",
    EXPLORER: componentExplorerFor(plan),
    REVIEW_SYNC: reviewSync,
    NAV: navFor(plan),
    FONTS: fonts,
    STYLE: themedStyle,
    MERMAID: "",
    CLIENT: staticMode ? staticPlanClientScript : interactivePlanClientScript,
  };
  const fillShell = (content: string): string =>
    template.replace(/\{\{([A-Z_]+)\}\}/g, (match, name: string) => (name === "CONTENT" ? content : shellSlots[name] ?? match));
  const ids = [...plan.plan.blocks, ...(plan.canvas?.blocks ?? [])].map((block) => block.id);
  if (plan.plan.review || plan.canvas?.review) ids.push(...collectHtmlIds(fillShell("")));
  const content = [
    renderReview(renderBlocks(plan.plan.reviewBlocks ?? plan.plan.blocks, { staticMode, componentExplorer }), plan.plan.review, "muse-review", ids),
    plan.canvas ? `<section class="ve-ip-block ve-ip-card" id="canvas"><div class="ve-ip-label">Canvas</div><h2>Canvas</h2>${renderReview(renderBlocks(plan.canvas.reviewBlocks ?? plan.canvas.blocks, { staticMode, componentExplorer: false }), plan.canvas.review, "canvas-review", ids)}</section>` : "",
    staticMode ? await renderFontNotices() : "",
  ].join("\n");
  shellSlots.MERMAID = hasDiagram(plan) ? await mermaidRuntimeScript() : "";
  const html = fillShell(content);
  const blocks = [...plan.plan.blocks, ...(plan.canvas?.blocks ?? [])];
  const componentExplorerBlocks = componentExplorer ? new Set(plan.plan.blocks) : undefined;
  const expectedIds = blocks.map(({ id }) => id);
  if (plan.canvas) expectedIds.push("canvas");
  for (const block of blocks) {
    if (block.type !== "CommentAnchor" || componentExplorerBlocks?.has(block)) {
      expectedIds.push(...getRendererOwnedIdsByRole(block, "title"));
    }
    expectedIds.push(...getRendererOwnedIdsByRole(block, "instructions"));
    if (staticMode) continue;
    expectedIds.push(...getRendererOwnedIdsByRole(block, "tabs"), ...getRendererOwnedIdsByRole(block, "panels"));
  }
  const idErrors = validateRenderedHtmlIds(html, expectedIds);
  if (idErrors.length) throw new Error(`Invalid rendered HTML:\n${idErrors.join("\n")}`);
  return html;
}

function renderParseErrorPage(error: PlanParseError): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'" />
<title>Plan could not be parsed</title>
<style>
:root { color-scheme: light dark; --page: #f3f1ea; --ink: #1d1c19; --muted: #5d5a52; --line: #d9d5c9; }
@media (prefers-color-scheme: dark) { :root { --page: #161512; --ink: #ecebe6; --muted: #a8a59b; --line: #3a3832; } }
body { margin: 0; background: var(--page); color: var(--ink); font: 16px/1.5 "Inter Tight", "Helvetica Neue", Arial, system-ui, sans-serif; }
main { max-width: 44rem; margin: 0 auto; padding: 3rem 1.25rem; }
h1 { font-size: 1.6rem; line-height: 1.2; margin: 0 0 1rem; }
p { color: var(--muted); }
pre { white-space: pre-wrap; overflow-wrap: anywhere; border: 1px solid var(--line); border-radius: 6px; padding: 1rem; font: 14px/1.45 "JetBrains Mono", ui-monospace, monospace; color: var(--ink); }
</style>
</head>
<body>
<main data-plan-parse-error>
<h1>This plan could not be parsed</h1>
<p>${escapeHtml(error.file)}, line ${error.line}, column ${error.column}</p>
<pre>${escapeHtml(error.reason)}</pre>
<p>Fix the MDX at that line, then render again. No review controls are shown until the plan parses.</p>
<ul>
<li>JSON or code in prose or in a legacy <code>Tabs</code> panel: put it in a fenced code block (three backticks and a language such as <code>json</code>), or escape each brace as <code>\\{</code>.</li>
<li>A bare <code>&lt;</code> such as <code>Latency &lt;100ms</code>: write <code>\\&lt;</code> or <code>&amp;lt;</code>.</li>
<li>An HTML comment: use an MDX comment, <code>{/* note */}</code>.</li>
<li>Code, JSON or HTML inside a part such as <code>AnnotatedCode</code>, <code>Tabs</code> or <code>Wireframe</code>: wrap that body in a fenced code block inside the part.</li>
<li>A component shown as an example: put it in a fenced code block, never in a <code>&lt;div&gt;</code>, <code>&lt;pre&gt;</code> or an indented line.</li>
</ul>
</main>
</body>
</html>
`;
}

async function manifestDist(rootDir: string): Promise<string | undefined> {
  try {
    const dist = (JSON.parse(await readFile(join(rootDir, "visual-explainer.json"), "utf8")) as { dist?: unknown }).dist;
    return typeof dist === "string" && confinedRelativePath(rootDir, dist) ? dist : undefined;
  } catch {
    return undefined;
  }
}

export async function writeParseErrorPage(rootDir: string, error: PlanParseError, outputDists?: readonly string[]) {
  const page = renderParseErrorPage(error);
  const dists = [...new Set(outputDists ?? ["dist", (await manifestDist(rootDir)) ?? "dist"])];
  for (const dist of dists) {
    if (!confinedRelativePath(rootDir, dist)) throw new Error(`Parse-error output directory is outside the plan root: ${dist}`);
  }
  const distDirs = dists.map((dist) => join(rootDir, dist));
  for (const distDir of distDirs) await assertNoSymlinkPath(rootDir, distDir);
  await Promise.all(distDirs.map((distDir) => mkdir(distDir, { recursive: true })));

  const outputs = distDirs.map((distDir) => ({
    indexPath: join(distDir, "index.html"),
    staticExportPath: join(distDir, "static-export.html"),
  }));
  const targetPaths = outputs.flatMap(({ indexPath, staticExportPath }) => [indexPath, staticExportPath]);
  for (const path of targetPaths) await assertNoSymlinkPath(rootDir, path);
  await Promise.all(targetPaths.map((path) => writeAtomically(path, page)));
  return { ...outputs[outputs.length - 1], parseError: error };
}

export async function renderPlanFolder(
  rootDir: string,
  design?: DesignResolveOptions,
): Promise<{ indexPath: string; staticExportPath: string; parseError?: PlanParseError }> {
  const file = (await stat(rootDir)).isFile();
  const mdx = join(rootDir, "plan.mdx");
  if (file || !(await Bun.file(mdx).exists())) return (await import("./render-page")).renderPageFile(rootDir, design);
  try {
    return await renderInteractiveOrDocument(rootDir, mdx, design);
  } catch (error) {
    if (error instanceof PlanParseError) return writeParseErrorPage(rootDir, error);
    throw error;
  }
}

async function renderInteractiveOrDocument(rootDir: string, mdx: string, design?: DesignResolveOptions) {
  const source = await readFile(mdx, "utf8");
  const [canvas, manifest] = await Promise.all([
    readOptionalSource(join(rootDir, "canvas.mdx")),
    readOptionalSource(join(rootDir, "visual-explainer.json")),
  ]);
  const extraInteractivePart = canvas !== undefined ? "canvas.mdx" : manifest !== undefined ? "visual-explainer.json" : undefined;
  const decision = await (await import("./routing")).inspectPlanRenderer(source, mdx, extraInteractivePart);
  if (!decision.needsInteractiveRenderer) {
    return (await import("./render-page")).renderPageFile(rootDir, design, {
      source,
      code: decision.code,
      payloads: decision.payloads,
    });
  }
  const plan = await loadPlanFolderFromSources(rootDir, { plan: source, canvas, manifest }, { plan: decision.inspection });
  const distDir = join(rootDir, plan.manifest.dist);
  const indexPath = join(distDir, "index.html");
  const staticExportPath = join(distDir, "static-export.html");
  const notices = await readdir(join(import.meta.dir, "assets", "notices"));
  await assertNoSymlinkOutputs(rootDir, [
    indexPath,
    staticExportPath,
    ...FONT_ASSETS.map(({ filename }) => join(distDir, "assets", filename)),
    ...notices.map((notice) => join(distDir, "assets", "notices", notice)),
  ]);
  await mkdir(distDir, { recursive: true });
  await copyFontAssets(distDir);
  const shell = await readShellTemplate();
  await writeFile(indexPath, await renderPlanHtml(plan, false, shell, design));
  await writeFile(staticExportPath, await renderPlanHtml(plan, true, shell, design));
  return { indexPath, staticExportPath };
}

if (import.meta.main) {
  const dir = process.argv[2];
  if (!dir) throw new Error("Usage: bun render.ts <plan-dir>");
  const result = await renderPlanFolder(dir);
  console.log(JSON.stringify(result, null, 2));
}
async function assertNoSymlinkPath(rootDir: string, targetPath: string): Promise<void> {
  const rootPath = resolve(rootDir);
  const relativePath = relative(rootPath, resolve(targetPath));
  if (!relativePath || relativePath === ".." || relativePath.startsWith(`..${sep}`) || isAbsolute(relativePath)) {
    throw new Error(`Render output path is outside the output root: ${targetPath}`);
  }

  let current = await realpath(rootDir);
  for (const segment of relativePath.split(sep).filter(Boolean)) {
    current = join(current, segment);
    try {
      if ((await lstat(current)).isSymbolicLink()) {
        throw new Error(`Refusing to write render output through a symbolic link: ${targetPath}`);
      }
    } catch (error) {
      if (typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT") break;
      throw error;
    }
  }
}

export async function assertNoSymlinkOutputs(rootDir: string, targetPaths: readonly string[]): Promise<void> {
  await Promise.all(targetPaths.map((path) => assertNoSymlinkPath(rootDir, path)));
}

async function writeAtomically(path: string, contents: string): Promise<void> {
  const temporary = join(dirname(path), `.${basename(path)}.${randomUUID()}.tmp`);
  try {
    await writeFile(temporary, contents, { flag: "wx" });
    await rename(temporary, path);
  } catch (error) {
    await rm(temporary, { force: true });
    throw error;
  }
}
async function readOptionalSource(path: string): Promise<string | undefined> {
  try {
    return await readFile(path, "utf8");
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT") return undefined;
    throw error;
  }
}
