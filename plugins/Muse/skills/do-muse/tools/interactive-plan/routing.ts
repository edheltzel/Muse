import { basename } from "node:path";

import { registry } from "../../../../components/registry.generated";
import { frontmatterLineCount, inspectMdxBody, parseFrontmatter, preparePlan } from "./mdx-loader";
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

function hasPipeRow(text: string): boolean {
  return text.split("\n").some((line) => {
    const cells = line.split("|").map((cell) => cell.trim()).filter(Boolean);
    return cells.length >= 2;
  });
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
    else if (name === "PlanSummary" || name === "RiskRegister" || name === "DecisionMatrix" || name === "Wireframe") {
      const native = hasAttr(node, name === "PlanSummary" ? "label" : "caption");
      if (native) route.document.push(usage);
      else route.interactive.push(usage);
    } else if (name === "Callout") {
      const tone = attrString(node, "tone");
      if (tone !== undefined && !NATIVE_CALLOUT_TONES.has(tone)) route.interactive.push(usage);
    } else if (name === "Table") {
      const native = hasAttr(node, "caption") || hasAttr(node, "columns") || CHIP_CELL.test(textOf(node));
      if (hasAttr(node, "title")) route.interactive.push(usage);
      if (native) route.document.push(usage);
      else if (!hasAttr(node, "title") && hasPipeRow(textOf(node))) route.interactive.push(usage);
    } else if (name === "Tabs") {
      if (hasAttr(node, "title")) route.interactive.push(usage);
      else if (!hasChildElement(node, "Tab")) route.interactive.push(usage);
    } else if (name === "FileTree") {
      if (hasAttr(node, "title")) route.interactive.push(usage);
      else if (hasAttr(node, "entries")) route.document.push(usage);
    }
  }
  for (const child of node.children ?? []) classify(child, lineOffset, route);
}

export async function planNeedsInteractiveRenderer(
  source: string,
  path: string,
  extraInteractivePart?: string,
): Promise<boolean> {
  const { body } = parseFrontmatter(source);
  const lineOffset = frontmatterLineCount(source, body);
  const route: Route = { interactive: [], document: [] };
  await inspectMdxBody(preparePlan(source, basename(path)).source, basename(path), (tree) => classify(tree as TreeNode, lineOffset, route));
  if (extraInteractivePart) route.interactive.push({ name: extraInteractivePart, line: 1, column: 1 });
  if (route.interactive.length && route.document.length) throw mixedError(path, route);
  return route.interactive.length > 0;
}
