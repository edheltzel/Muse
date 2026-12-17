import { compile } from "@mdx-js/mdx";

import { registry } from "../../../../components/registry.generated";
import { parseFrontmatter } from "./mdx-loader";
import { MDX_COMPONENT_NAMES } from "./shared";

/**
 * Decide which renderer a plan folder needs by looking at the MDX parts the
 * plan actually uses. Mentions inside code fences or inline code are not
 * parts, so a document that merely talks about an interactive component
 * stays a document. A plan that mixes interactive-only parts with Poncho
 * document parts is refused by name instead of failing later inside the
 * wrong loader (unknown component, missing id, or a chip printed as text).
 */

const LEGACY_NAMES = new Set<string>(MDX_COMPONENT_NAMES);
const NATIVE_NAMES = new Set(Object.keys(registry));
const NATIVE_CALLOUT_TONES = new Set(["note", "tip", "warn", "stop"]);
const CHIP_CELL = /^\s*\[(?:ok|warn|info|stop|neutral)\]\s+/m;

interface PartUsage {
  name: string;
  line: number;
  column: number;
}

interface Route {
  interactive: PartUsage[];
  document: PartUsage[];
}

function mixedError(path: string, route: Route): Error {
  const interactiveNames = [...new Set(route.interactive.map((part) => part.name))].join(", ");
  const documentNames = [...new Set(route.document.map((part) => part.name))].join(", ");
  const at = route.document[0];
  const where = at ? `${path}:${at.line}:${at.column}` : path;
  return new Error(
    `${where} plan mixes interactive-only parts (${interactiveNames}) with Poncho document parts (${documentNames}). `
    + `Split it into two plans: the interactive renderer cannot render ${documentNames}, and the document renderer cannot render ${interactiveNames}.`,
  );
}

type TreeNode = {
  type?: string;
  name?: string;
  value?: string;
  attributes?: Array<{ type?: string; name?: string; value?: unknown }>;
  children?: TreeNode[];
  position?: { start?: { line?: number; column?: number } };
};

function attrString(node: TreeNode, name: string): string | undefined {
  const attr = node.attributes?.find((candidate) => candidate.type === "mdxJsxAttribute" && candidate.name === name);
  if (!attr) return undefined;
  if (typeof attr.value === "string") return attr.value;
  const expression = (attr.value as { data?: { estree?: { body?: Array<{ expression?: { type?: string; value?: unknown } }> } } })?.data?.estree?.body?.[0]?.expression;
  return expression?.type === "Literal" && typeof expression.value === "string" ? expression.value : undefined;
}

function hasAttr(node: TreeNode, name: string): boolean {
  return node.attributes?.some((candidate) => candidate.type === "mdxJsxAttribute" && candidate.name === name) ?? false;
}

function textOf(node: TreeNode): string {
  if (node.type === "text") return node.value ?? "";
  return (node.children ?? []).map(textOf).join("");
}

function hasChildElement(node: TreeNode, name: string): boolean {
  return (node.children ?? []).some((child) => child.name === name || hasChildElement(child, name));
}

function classify(node: TreeNode, lineOffset: number, route: Route): void {
  const name = node.name;
  if (name) {
    const line = (node.position?.start?.line ?? 1) + lineOffset;
    const column = node.position?.start?.column ?? 1;
    const usage = { name, line, column };
    const legacyOnly = LEGACY_NAMES.has(name) && !NATIVE_NAMES.has(name);
    const nativeOnly = NATIVE_NAMES.has(name) && !LEGACY_NAMES.has(name);
    if (legacyOnly) route.interactive.push(usage);
    else if (nativeOnly) route.document.push(usage);
    else if (name === "Callout") {
      const tone = attrString(node, "tone");
      if (tone !== undefined && !NATIVE_CALLOUT_TONES.has(tone)) route.interactive.push(usage);
    } else if (name === "Table") {
      if (hasAttr(node, "title")) route.interactive.push(usage);
      if (hasAttr(node, "caption") || hasAttr(node, "columns") || CHIP_CELL.test(textOf(node))) route.document.push(usage);
    } else if (name === "Tabs") {
      if (hasAttr(node, "title")) route.interactive.push(usage);
      else if (!hasChildElement(node, "Tab") && textOf(node).trimStart().startsWith("file:")) route.interactive.push(usage);
    } else if (name === "FileTree") {
      if (hasAttr(node, "title")) route.interactive.push(usage);
      else if (hasAttr(node, "entries")) route.document.push(usage);
    }
  }
  for (const child of node.children ?? []) classify(child, lineOffset, route);
}

function stripCode(source: string): string {
  return source
    .replace(/^(?:```|~~~)[^\n]*\n[\s\S]*?^(?:```|~~~)\s*$/gm, "")
    .replace(/`[^`\n]*`/g, "``");
}

function lineAt(source: string, index: number): number {
  return source.slice(0, index).split("\n").length;
}

function regexRoute(source: string): Route {
  const stripped = stripCode(source);
  const route: Route = { interactive: [], document: [] };
  const collect = (target: PartUsage[], pattern: RegExp) => {
    for (const match of stripped.matchAll(pattern)) {
      target.push({ name: match[1], line: lineAt(stripped, match.index ?? 0), column: 1 });
    }
  };
  const legacyOnly = [...LEGACY_NAMES].filter((name) => !NATIVE_NAMES.has(name));
  collect(route.interactive, new RegExp(`<(${legacyOnly.join("|")})[\\s/>]`, "g"));
  if (/<(?:Table|Tabs|FileTree)\s[^>]*\btitle=/.test(stripped)) {
    route.interactive.push({ name: "Table/Tabs/FileTree title", line: 1, column: 1 });
  }
  if (/<Tabs\b[^>]*>\s*file:/.test(stripped)) route.interactive.push({ name: "Tabs", line: 1, column: 1 });
  if (/<Callout\b[^>]*\btone\s*=\s*(?:["']decision["']|\{\s*["']decision["']\s*\})/.test(stripped)) {
    route.interactive.push({ name: "Callout", line: 1, column: 1 });
  }
  const nativeOnly = [...NATIVE_NAMES].filter((name) => !LEGACY_NAMES.has(name));
  collect(route.document, new RegExp(`<(${nativeOnly.join("|")})[\\s/>]`, "g"));
  if (/<Table\b[^>]*\bcaption=/.test(stripped) || CHIP_CELL.test(stripped)) {
    route.document.push({ name: "Table", line: 1, column: 1 });
  }
  return route;
}

export async function planNeedsInteractiveRenderer(
  source: string,
  path: string,
  extraInteractivePart?: string,
): Promise<boolean> {
  const { body } = parseFrontmatter(source);
  const lineOffset = source.endsWith(body)
    ? (source.slice(0, source.length - body.length).match(/\n/g)?.length ?? 0)
    : 0;
  let route: Route;
  try {
    const captured: Route = { interactive: [], document: [] };
    const capture = () => (tree: TreeNode) => {
      classify(tree, lineOffset, captured);
    };
    await compile(body, { format: "mdx", remarkPlugins: [capture] as never });
    route = captured;
  } catch {
    route = regexRoute(body);
    for (const part of [...route.interactive, ...route.document]) part.line += lineOffset;
  }
  if (extraInteractivePart) route.interactive.push({ name: extraInteractivePart, line: 1, column: 1 });
  if (route.interactive.length && route.document.length) throw mixedError(path, route);
  return route.interactive.length > 0;
}
