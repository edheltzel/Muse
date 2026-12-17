import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { copyFontAssets, fontFaceCss, MERMAID_SHA384, MERMAID_URL, readFontNotices } from "./assets";
import { interactivePlanClientScript, staticPlanClientScript } from "./client";
import { escapeHtml, renderBlocks } from "./components";
import { loadDesignColors, type DesignResolveOptions } from "./design";
import { loadPlanFolder, type LoadedPlanFolder } from "./mdx-loader";
import { validateRenderedHtmlIds } from "./schema";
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
<script src="{{MERMAID_URL}}" integrity="sha384-{{MERMAID_SRI}}" crossorigin="anonymous"></script>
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
  const themedStyle = `${tokens}\n${review}\n:root { --primary: ${colors.primary}; --accent: ${colors.primary}; }\n:root[data-theme="dark"] { --primary: ${colors.primary}; --accent: ${colors.primary}; }`;
  const componentExplorer = plan.manifest.kind === "styleguide";
  const content = [
    renderBlocks(plan.plan.blocks, { staticMode, componentExplorer }),
    plan.canvas ? `<section class="ve-ip-block ve-ip-card" id="canvas"><div class="ve-ip-label">Canvas</div><h2>Canvas</h2>${renderBlocks(plan.canvas.blocks, { staticMode, componentExplorer: false })}</section>` : "",
    staticMode ? await renderFontNotices() : "",
  ].join("\n");
  const fonts = await fontFaceCss(staticMode);
  const reviewSync = staticMode
    ? ""
    : `<section class="ve-ip-review-sync" data-review-sync aria-live="polite"><strong data-review-sync-title>Loading saved review…</strong><span data-review-sync-detail>Review controls unlock after server state and comments load.</span><button type="button" data-review-retry hidden>Retry</button></section>`;
  const html = template
    .replaceAll("{{TITLE}}", escapeHtml(plan.manifest.title))
    .replaceAll("{{KIND}}", escapeHtml(plan.manifest.kind))
    .replaceAll("{{SUBTITLE}}", componentExplorer ? "A human-facing reference for every renderer-owned MDX component." : staticMode ? "Static export. Interactive persistence requires the local review bridge." : "Local interactive review surface.")
    .replaceAll("{{REVIEW_AUTHORITY}}", staticMode ? "static" : "loading")
    .replaceAll("{{EXPLORER}}", componentExplorerFor(plan))
    .replaceAll("{{REVIEW_SYNC}}", reviewSync)
    .replaceAll("{{NAV}}", navFor(plan))
    .replaceAll("{{CONTENT}}", content)
    .replaceAll("{{FONTS}}", fonts)
    .replaceAll("{{STYLE}}", themedStyle)
    .replaceAll("{{MERMAID_URL}}", MERMAID_URL)
    .replaceAll("{{MERMAID_SRI}}", MERMAID_SHA384)
    .replaceAll("{{CLIENT}}", staticMode ? staticPlanClientScript : interactivePlanClientScript);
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

export async function renderPlanFolder(
  rootDir: string,
  design?: DesignResolveOptions,
): Promise<{ indexPath: string; staticExportPath: string }> {
  const file = (await stat(rootDir)).isFile();
  const mdx = join(rootDir, "plan.mdx");
  if (file || !(await Bun.file(mdx).exists())) return (await import("./render-page")).renderPageFile(rootDir, undefined, design);
  const source = await readFile(mdx, "utf8");
  const extraInteractivePart = await Bun.file(join(rootDir, "canvas.mdx")).exists()
    ? "canvas.mdx"
    : await Bun.file(join(rootDir, "visual-explainer.json")).exists()
      ? "visual-explainer.json"
      : undefined;
  const { planNeedsInteractiveRenderer } = await import("./routing");
  const needsReview = await planNeedsInteractiveRenderer(source, mdx, extraInteractivePart);
  if (!needsReview) return (await import("./render-page")).renderPageFile(rootDir, undefined, design);
  const plan = await loadPlanFolder(rootDir);
  const distDir = join(rootDir, plan.manifest.dist);
  await mkdir(distDir, { recursive: true });
  await copyFontAssets(distDir);
  const indexPath = join(distDir, "index.html");
  const staticExportPath = join(distDir, "static-export.html");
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
