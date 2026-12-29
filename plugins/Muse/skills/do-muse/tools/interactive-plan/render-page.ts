import { watchCommand } from "./delivery";
import { decisionLog, decisionLogHtml } from "./decision-log";
import { chatButton, chatDrawer } from "./live-chat";
import { feedbackPanel, feedbackScript, feedbackStyles } from "./document-client";
import { diagramScript } from "./diagram-client";
import { explorerScript } from "./explorer-client";
import { prepareReview, renderReview, reviewTitle, reviewStyles } from "./review-render";
import { compile, run } from "@mdx-js/mdx";
import { cp, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { basename, dirname, extname, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as runtime from "react/jsx-runtime";

import { registry } from "../../../../components/registry.generated";
import { ReviewContext, type ReviewPage, type ReviewParts } from "../../../../components/review-context";
import { bindComponents, remarkValidateComponents, type MusePayload } from "../../../../components/validate";
import { assertUniqueBlockIds } from "../../../../design/patterns/document";
import { fontFaceCss, readFontNotices } from "./assets";
import { loadDesignColors, type DesignResolveOptions } from "./design";
import { parseFrontmatter, PlanParseError, planParseError, frontmatterLineCount } from "./mdx-loader";
import { assertNoSymlinkOutputs, writeParseErrorPage } from "./render";
import { addOutline, outlineHtml } from "./outline";
import { readCommentMeta, readReviewData } from "./review-data";
import { readiness, reviewItems, type Readiness, type ReviewItem } from "./review-readiness";
import { escapeHtml } from "./shared";
import { pathsOf, readSources, sourceDrawer, sourceScript, sourcesHtml } from "./source-preview";
import { tableScript } from "./table-client";

export type PageFormat = "md" | "mdx";

export interface PageInput {
  source: string;
  format: PageFormat;
  title?: string;
  path?: string;
  staticMode?: boolean;
  reviewVersion?: string;
  design?: DesignResolveOptions;
}


export const DESIGN_DIR = join(import.meta.dir, "../../../../design");
const PATTERNS_DIR = join(DESIGN_DIR, "patterns");
export const PAGE_STYLESHEETS = ["patterns/tokens.css", "patterns/patterns.css", "patterns/document.css", "diagram-viewer.css", "muse.css"] as const;

const THEME_SCRIPT = `(()=>{const k="muse-theme",r=document.documentElement;let t="light";try{t=localStorage.getItem(k)||(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light")}catch{}r.dataset.theme=t;document.addEventListener("DOMContentLoaded",()=>{const b=document.querySelector("[data-theme-toggle]");if(!b)return;const sync=()=>b.setAttribute("aria-pressed",String(r.dataset.theme==="dark"));sync();b.hidden=false;b.addEventListener("click",()=>{r.dataset.theme=r.dataset.theme==="dark"?"light":"dark";sync();try{localStorage.setItem(k,r.dataset.theme)}catch{}})})})();`;

async function readAsset(path: string): Promise<string> {
  return (await readFile(path, "utf8")).replace(/\r\n?/g, "\n");
}

function sha256(text: string): string {
  return `'sha256-${new Bun.CryptoHasher("sha256").update(text).digest("base64")}'`;
}

function pageTitle(body: string, frontmatter: Record<string, string>, fallback?: string): string {
  return frontmatter.title || body.match(/^#\s+(.+?)\s*#*\s*$/m)?.[1] || fallback || "Untitled";
}

async function renderContent(
  body: string,
  format: PageFormat,
  path: string,
  offset: number,
  review: ReviewPage,
): Promise<string> {
  const payloads = new Map<string, MusePayload>();
  const components = bindComponents(registry, payloads, (name, props) => recordForHandoff(review, name, props));
  const remarkPlugins = format === "mdx" ? [[remarkValidateComponents, { registry, payloads, path, lineOffset: offset }] as const] : [];
  const code = String(await compile(body, { format, outputFormat: "function-body", remarkPlugins: remarkPlugins as never }));
  const { default: Content } = (await run(code, { ...runtime, baseUrl: pathToFileURL(resolve(path)).href })) as { default: ComponentType<{ components: typeof components }> };
  return renderToStaticMarkup(createElement(ReviewContext.Provider, { value: review }, createElement(Content, { components })));
}

function recordForHandoff({ parts, files, plain }: ReviewPage, name: string, props: Record<string, unknown>): void {
  files.push(...pathsOf(name, props).map(plain));
  if (name === "Step") {
    const { title, status } = props as { title: string; status?: string };
    parts.scope.push(plain(status ? `${title} (${status})` : title));
  } else if (name === "DecisionMatrix") {
    const { caption, chosen } = props as { caption: string; chosen?: string };
    parts.decisions.push(plain(`${caption}: ${chosen ?? "no choice recorded"}`));
  } else if (name === "RiskRegister") {
    for (const risk of (props as { risks: { name: string; likelihood: { label: string }; impact: { label: string }; mitigation: string }[] }).risks) {
      parts.risks.push(plain(`${risk.name}: ${risk.mitigation} (likelihood ${risk.likelihood.label}, impact ${risk.impact.label})`));
    }
  }
}

export interface RenderedPages {
  title: string;
  index: string;
  staticExport: string;
  /** The document as rendered, without the page around it. */
  content: string;
  parts: ReviewParts;
  items: ReviewItem[];
  readiness: Readiness;
}

export async function renderPages(input: Omit<PageInput, "staticMode">): Promise<RenderedPages> {
  const { source, view } = prepareReview(input.source, input.format);
  const { frontmatter, body } = parseFrontmatter(source);
  const title = reviewTitle(pageTitle(body, frontmatter, input.title), view);
  const review: ReviewPage = {
    data: readReviewData(input.source),
    parts: { questions: [], checks: [], pending: [], scope: [], decisions: [], risks: [] },
    files: [],
    live: Boolean(input.reviewVersion),
    plain: (text) => reviewTitle(text, view),
  };
  const items = view ? reviewItems(view.threads, readCommentMeta(input.source)) : [];
  if (view) view.items = items;
  const path = input.path ?? `page.${input.format}`;
  const offset = frontmatterLineCount(source, body);
  const unlinked = await renderContent(body, input.format, path, offset, review).catch((error: unknown) => {
    throw planParseError(error, path, offset);
  });
  const { html: rendered, entries } = addOutline(unlinked, review.plain);
  const content = renderReview(rendered, view, decisionLogHtml(decisionLog(review.parts, review.data)));
  assertUniqueBlockIds(content);
  // The component explorer has its own index.
  const outline = content.includes("data-muse-explorer") ? "" : outlineHtml(entries, Boolean(input.reviewVersion));
  const links = [...rendered.matchAll(/<a href="([^"]+)"/g)].map(([, href]) => href.replaceAll("&amp;", "&"));
  const sources = await readSources(resolve(path), { links, paths: review.files });
  const ready = readiness(items, review.parts, review.data);
  const scripts = [THEME_SCRIPT];
  if (input.reviewVersion) scripts.push(feedbackScript);
  if (sources.length) scripts.push(sourceScript);
  if (content.includes('data-block="table"')) scripts.push(tableScript);
  if (content.includes("data-muse-diagram-root")) scripts.push(diagramScript);
  if (content.includes("data-muse-explorer")) scripts.push(explorerScript);
  if (content.includes("<poncho-tabs")) scripts.push(await readAsset(join(PATTERNS_DIR, "tabs.js")));
  const styleSources = await Promise.all(PAGE_STYLESHEETS.map((file) => readAsset(join(DESIGN_DIR, file))));
  const colors = await loadDesignColors(input.design);
  const accentOverride = `${input.reviewVersion ? feedbackStyles : ""}${view || input.reviewVersion ? reviewStyles : ""}:root { --primary: ${colors.primary}; --accent: ${colors.primary}; }\n:root[data-theme="dark"] { --primary: ${colors.primary}; --accent: ${colors.primary}; }`;
  const fonts = await fontFaceCss();
  const notices = (await readFontNotices()).map(({ text }) => `<pre>${escapeHtml(text)}</pre>`).join("");
  const shell = (staticMode: boolean) => {
    const styles = staticMode
      ? `${styleSources.map((css) => `<style>${css}</style>`).join("")}<style>${accentOverride}</style>`
      : `${PAGE_STYLESHEETS.map((file) => `<link rel="stylesheet" href="design/${file}">`).join("")}<style>${accentOverride}</style>`;
    const styleSrc = staticMode ? `${styleSources.map(sha256).join(" ")} ${sha256(accentOverride)}` : `'self' ${sha256(accentOverride)}`;
    const csp = [
      "default-src 'none'",
      `style-src ${styleSrc} ${sha256(fonts)}`,
      "img-src 'self' data:",
      "font-src 'self' data:",
      `script-src ${scripts.map(sha256).join(" ")}`,
      ...(input.reviewVersion ? ["connect-src 'self'"] : []),
      "base-uri 'none'",
      "form-action 'none'",
    ].join("; ");
    const [themeScript, ...bodyScripts] = scripts;
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<style>${fonts}</style>
${styles}
<script>${themeScript}</script>
</head>
<body${input.reviewVersion ? ` data-document="${new Bun.CryptoHasher("sha256").update(resolve(path)).digest("hex").slice(0, 16)}" data-watch="${escapeHtml(watchCommand(resolve(path)))}" data-version="${escapeHtml(input.reviewVersion)}" data-readiness="${escapeHtml(JSON.stringify(ready))}"` : ""}>
<div class="column muse-page">
<header class="muse-page__head"><p class="eyebrow">Muse</p>${input.reviewVersion ? chatButton : ""}<button type="button" class="btn" data-theme-toggle aria-pressed="false" hidden>Dark theme</button></header>
${outline}<main class="muse-page__doc"><article class="doc">${content}</article></main>
${sources.length ? sourcesHtml(sources) + sourceDrawer : ""}${input.reviewVersion ? feedbackPanel + chatDrawer : ""}<details class="muse-notices"><summary>Font licenses</summary>${notices}</details>
</div>
${bodyScripts.map((script) => `<script>${script}</script>`).join("\n")}
</body>
</html>
`;
  };
  return { title, index: shell(false), staticExport: shell(true), content, parts: review.parts, items, readiness: ready };
}

export async function renderPage(input: PageInput): Promise<string> {
  const pages = await renderPages(input);
  return input.staticMode ? pages.staticExport : pages.index;
}

/** The document itself, or the plan inside a folder. */
export async function resolveSource(inputPath: string): Promise<string> {
  if ((await stat(inputPath)).isFile()) return inputPath;
  for (const name of ["plan.mdx", "plan.md"]) {
    const file = join(inputPath, name);
    if (await isFile(file)) return file;
  }
  throw new Error(`No plan.mdx or plan.md in ${inputPath}`);
}

const isFile = (path: string) => stat(path).then((found) => found.isFile(), () => false);

const RETIRED_FILES = {
  "canvas.mdx": "Move its parts into plan.mdx, which can hold every part, then delete canvas.mdx.",
  "visual-explainer.json": "Move title, slug and kind to the frontmatter of plan.mdx, then delete visual-explainer.json.",
};

/** Older plans had companion files. Ignoring them would silently drop content. */
export async function refuseRetiredFiles(file: string): Promise<void> {
  if (!["plan.md", "plan.mdx"].includes(basename(file))) return;
  for (const [name, fix] of Object.entries(RETIRED_FILES)) {
    if (await isFile(join(dirname(file), name))) throw new PlanParseError(name, 1, 1, `${name} is no longer read. ${fix}`);
  }
}

export function pageFormat(file: string): PageFormat {
  const suffix = extname(file).toLowerCase();
  if (suffix === ".md" || suffix === ".mdx") return suffix.slice(1) as PageFormat;
  throw new Error(`Cannot render ${file}: only .md and .mdx files are supported`);
}

export async function renderPageFile(
  inputPath: string,
  design?: DesignResolveOptions,
): Promise<{ indexPath: string; staticExportPath: string; parseError?: PlanParseError }> {
  const file = await resolveSource(inputPath);
  const dist = join(dirname(file), "dist");
  const format = pageFormat(file);
  const source = await readFile(file, "utf8");
  const path = relative(process.cwd(), file) || file;
  let pages: RenderedPages;
  try {
    await refuseRetiredFiles(file);
    pages = await renderPages({ source, format, title: basename(file, extname(file)), path, design });
  } catch (error) {
    return writeParseErrorPage(dist, planParseError(error, path, 0));
  }

  const indexPath = join(dist, "index.html");
  const staticExportPath = join(dist, "static-export.html");
  await assertNoSymlinkOutputs(dirname(resolve(dist)), [
    indexPath,
    staticExportPath,
    ...PAGE_STYLESHEETS.map((name) => join(dist, "design", name)),
  ]);
  await mkdir(join(dist, "design", "patterns"), { recursive: true });
  await Promise.all(PAGE_STYLESHEETS.map((name) => cp(join(DESIGN_DIR, name), join(dist, "design", name))));
  await writeFile(indexPath, pages.index);
  await writeFile(staticExportPath, pages.staticExport);
  return { indexPath, staticExportPath };
}
