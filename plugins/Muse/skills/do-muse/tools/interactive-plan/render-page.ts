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
import { escapeHtml } from "./components";
import { loadDesignColors, type DesignResolveOptions } from "./design";
import { parseFrontmatter, PlanParseError, planParseError, frontmatterLineCount } from "./mdx-loader";
import { assertNoSymlinkOutputs, writeParseErrorPage } from "./render";
import { readCommentMeta, readReviewData } from "./review-data";
import { readiness, reviewItems } from "./review-readiness";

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
export const PAGE_STYLESHEETS = ["patterns/tokens.css", "patterns/patterns.css", "patterns/document.css", "muse.css"] as const;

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

function lineOffset(source: string, body: string): number {
  return source.endsWith(body) ? (source.slice(0, source.length - body.length).match(/\n/g)?.length ?? 0) : 0;
}

async function renderContent(
  body: string,
  format: PageFormat,
  path: string,
  offset: number,
  review: ReviewPage,
  prepared?: PreparedPageRender,
): Promise<string> {
  const payloads = prepared?.payloads ?? new Map<string, MusePayload>();
  const components = bindComponents(registry, payloads);
  const remarkPlugins = format === "mdx" ? [[remarkValidateComponents, { registry, payloads, path, lineOffset: offset }] as const] : [];
  const code = prepared?.code ?? String(await compile(body, { format, outputFormat: "function-body", remarkPlugins: remarkPlugins as never }));
  const { default: Content } = (await run(code, { ...runtime, baseUrl: pathToFileURL(resolve(path)).href })) as { default: ComponentType<{ components: typeof components }> };
  return renderToStaticMarkup(createElement(ReviewContext.Provider, { value: review }, createElement(Content, { components })));
}

export interface RenderedPages {
  index: string;
  staticExport: string;
  parts: ReviewParts;
}

export async function renderPages(input: Omit<PageInput, "staticMode">, prepared?: PreparedPageRender): Promise<RenderedPages> {
  const { source, view } = prepareReview(input.source, input.format);
  const { frontmatter, body } = parseFrontmatter(source);
  const title = reviewTitle(pageTitle(body, frontmatter, input.title), view);
  const review: ReviewPage = {
    data: readReviewData(input.source),
    parts: { questions: [], checks: [] },
    live: Boolean(input.reviewVersion),
    plain: (text) => reviewTitle(text, view),
  };
  const items = view ? reviewItems(view.threads, readCommentMeta(input.source)) : [];
  if (view) view.items = items;
  const content = renderReview(await renderContent(body, input.format, input.path ?? `page.${input.format}`, lineOffset(source, body), review, prepared), view);
  assertUniqueBlockIds(content);
  const scripts = [THEME_SCRIPT];
  if (input.reviewVersion) scripts.push(feedbackScript);
  if (content.includes("data-muse-diagram-root")) scripts.push(diagramScript);
  if (content.includes("data-muse-explorer")) scripts.push(explorerScript);
  if (content.includes("<poncho-tabs")) scripts.push(await readAsset(join(PATTERNS_DIR, "tabs.js")));
  const styleSources = await Promise.all(PAGE_STYLESHEETS.map((file) => readAsset(join(DESIGN_DIR, file))));
  const colors = await loadDesignColors(input.design);
  const accentOverride = `${input.reviewVersion ? feedbackStyles : ""}${view ? reviewStyles : ""}:root { --primary: ${colors.primary}; --accent: ${colors.primary}; }\n:root[data-theme="dark"] { --primary: ${colors.primary}; --accent: ${colors.primary}; }`;
  const fonts = await fontFaceCss(true);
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
<body${input.reviewVersion ? ` data-version="${escapeHtml(input.reviewVersion)}" data-readiness="${escapeHtml(JSON.stringify(readiness(items, review.parts, review.data)))}"` : ""}>
<div class="column muse-page">
<header class="muse-page__head"><p class="eyebrow">Muse</p><button type="button" class="btn" data-theme-toggle aria-pressed="false" hidden>Dark theme</button></header>
<main class="muse-page__doc"><article class="doc">${content}</article></main>
${input.reviewVersion ? feedbackPanel : ""}<details class="muse-notices"><summary>Font licenses</summary>${notices}</details>
</div>
${bodyScripts.map((script) => `<script>${script}</script>`).join("\n")}
</body>
</html>
`;
  };
  return { index: shell(false), staticExport: shell(true), parts: review.parts };
}

export async function renderPage(input: PageInput): Promise<string> {
  const pages = await renderPages(input);
  return input.staticMode ? pages.staticExport : pages.index;
}

async function resolveSource(inputPath: string): Promise<{ file: string; outDir: string }> {
  if ((await stat(inputPath)).isFile()) return { file: inputPath, outDir: join(inputPath, "..", "dist") };
  for (const name of ["plan.mdx", "plan.md"]) {
    const file = join(inputPath, name);
    if (await stat(file).then((s) => s.isFile(), () => false)) return { file, outDir: join(inputPath, "dist") };
  }
  throw new Error(`No plan.mdx or plan.md in ${inputPath}`);
}

export function pageFormat(file: string): PageFormat {
  const suffix = extname(file).toLowerCase();
  if (suffix === ".md" || suffix === ".mdx") return suffix.slice(1) as PageFormat;
  throw new Error(`Cannot render ${file}: only .md and .mdx files are supported`);
}

export async function renderPageFile(
  inputPath: string,
  design?: DesignResolveOptions, prepared?: PreparedPageRender
): Promise<{ indexPath: string; staticExportPath: string; parseError?: PlanParseError }> {
  const source = await resolveSource(inputPath);
  const dist = source.outDir;
  const format = pageFormat(source.file);
  const text = prepared?.source ?? await readFile(source.file, "utf8");
  const fallback = basename(source.file, extname(source.file));
  const frontmatterOffset = frontmatterLineCount(text, parseFrontmatter(text).body);
  let pages: RenderedPages;
  try {
    pages = await renderPages({ source: text, format, title: fallback, path: relative(process.cwd(), source.file) || source.file, design }, prepared);
  } catch (error) {
    const parseError = planParseError(error, relative(process.cwd(), source.file) || source.file, frontmatterOffset);
    if (resolve(inputPath) !== resolve(source.file)) {
      return writeParseErrorPage(dirname(source.file), parseError);
    }
    return writeParseErrorPage(dirname(resolve(dist)), parseError, [basename(resolve(dist))]);
  }

  const indexPath = join(dist, "index.html");
  const staticExportPath = join(dist, "static-export.html");
  await assertNoSymlinkOutputs(dirname(resolve(dist)), [
    indexPath,
    staticExportPath,
    ...PAGE_STYLESHEETS.map((file) => join(dist, "design", file)),
  ]);
  await mkdir(join(dist, "design"), { recursive: true });
  await Promise.all(PAGE_STYLESHEETS.map(async (file) => {
    await mkdir(join(dist, "design", file, ".."), { recursive: true });
    await cp(join(DESIGN_DIR, file), join(dist, "design", file));
  }));
  await writeFile(indexPath, pages.index);
  await writeFile(staticExportPath, pages.staticExport);
  return { indexPath, staticExportPath };
}
export interface PreparedPageRender {
  source: string;
  code: string;
  payloads: Map<string, MusePayload>;
}
