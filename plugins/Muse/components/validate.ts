import { Children, createElement, isValidElement, type ComponentType, type ReactNode } from "react";
import type { z } from "zod";

import { allowedChildren, PipeError, type RegistryEntry } from "./define";
import { parsePipeRows } from "./pipe";
import { RETIRED_PARTS, usageHint } from "./retired";

export const MUSE_PROP = "__muse";

export interface MusePayload {
  at: string;
  pipe?: Record<string, unknown>;
}

interface Point {
  line: number;
  column: number;
}

interface EstreeNode {
  type: string;
  loc?: { start: Point };
  [key: string]: unknown;
}

interface Estree {
  data?: { estree?: EstreeNode | null };
}

interface MdxAttribute extends Estree {
  type: string;
  name?: string;
  value?: unknown;
}

interface MdxNode extends Estree {
  type: string;
  name?: string | null;
  value?: string;
  attributes?: MdxAttribute[];
  children?: MdxNode[];
  position?: { start: Point & { offset?: number }; end?: Point & { offset?: number } };
}

export interface ValidateOptions {
  registry: Record<string, RegistryEntry>;
  payloads: Map<string, MusePayload>;
  path: string;
  lineOffset?: number;
}

export class ComponentError extends Error {
  override name = "ComponentError";
}

const isJsx = (node: MdxNode) => node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement";
const IDENTIFIER = /^[$_\p{ID_Start}][$\u200C\u200D\p{ID_Continue}]*$/u;
const isComponentName = (name: string) => name.includes(".") || (IDENTIFIER.test(name) && !/^[a-z]/.test(name));
const isBlank = (node: MdxNode) => node.type === "text" && !node.value?.trim();

export function locate(options: ValidateOptions, node: MdxNode): string {
  const start = node.position?.start;
  return start ? `${options.path}:${start.line + (options.lineOffset ?? 0)}:${start.column}` : options.path;
}

function jsxName(node: EstreeNode): string {
  const name = node as { type: string; name?: unknown; object?: EstreeNode; property?: EstreeNode; namespace?: EstreeNode };
  if (name.type === "JSXIdentifier") return String(name.name);
  if (name.type === "JSXMemberExpression") return `${jsxName(name.object!)}.${jsxName(name.property!)}`;
  if (name.type === "JSXNamespacedName") return `${jsxName(name.namespace!)}:${jsxName(name.name as EstreeNode)}`;
  return "";
}

function findComponentJsx(node: unknown): EstreeNode | undefined {
  if (!node || typeof node !== "object") return undefined;
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findComponentJsx(item);
      if (found) return found;
    }
    return undefined;
  }
  const estree = node as EstreeNode;
  if (estree.type === "JSXElement" && isComponentName(jsxName((estree.openingElement as EstreeNode).name as EstreeNode))) return estree;
  for (const [key, value] of Object.entries(estree)) {
    if (key === "loc" || key === "range" || key === "comments") continue;
    const found = findComponentJsx(value);
    if (found) return found;
  }
  return undefined;
}

function estreesOf(node: MdxNode): EstreeNode[] {
  const trees = [node.data?.estree];
  for (const attribute of node.attributes ?? []) {
    trees.push(attribute.data?.estree);
    const value = attribute.value as Estree | undefined;
    if (value && typeof value === "object") trees.push(value.data?.estree);
  }
  return trees.filter((tree): tree is EstreeNode => Boolean(tree));
}

function patternNames(pattern: EstreeNode | null | undefined): EstreeNode[] {
  if (!pattern) return [];
  if (pattern.type === "Identifier") return [pattern];
  if (pattern.type === "ObjectPattern") return (pattern.properties as EstreeNode[]).flatMap((p) => patternNames((p.type === "RestElement" ? p.argument : p.value) as EstreeNode));
  if (pattern.type === "ArrayPattern") return (pattern.elements as (EstreeNode | null)[]).flatMap((p) => patternNames(p));
  if (pattern.type === "RestElement") return patternNames(pattern.argument as EstreeNode);
  if (pattern.type === "AssignmentPattern") return patternNames(pattern.left as EstreeNode);
  return [];
}

function declarationNames(declaration: EstreeNode | null | undefined): EstreeNode[] {
  if (!declaration) return [];
  if (declaration.type === "VariableDeclaration") return (declaration.declarations as EstreeNode[]).flatMap((d) => patternNames(d.id as EstreeNode));
  return declaration.id ? [declaration.id as EstreeNode] : [];
}

function esmBindings(program: EstreeNode): EstreeNode[] {
  return ((program.body as EstreeNode[]) ?? []).flatMap((statement) => {
    const specifiers = (statement.specifiers as EstreeNode[] | undefined) ?? [];
    if (statement.type === "ImportDeclaration") return specifiers.map((s) => s.local as EstreeNode);
    if (statement.type === "ExportNamedDeclaration") {
      const names = statement.source ? specifiers.map((s) => s.exported as EstreeNode) : specifiers.flatMap((s) => [s.exported as EstreeNode, s.local as EstreeNode]);
      return [...declarationNames(statement.declaration as EstreeNode), ...names];
    }
    if (statement.type === "ExportDefaultDeclaration") return declarationNames(statement.declaration as EstreeNode);
    if (statement.type === "ExportAllDeclaration") return [statement.exported as EstreeNode];
    return [];
  }).filter((name): name is EstreeNode => Boolean(name));
}

function bindingName(node: EstreeNode): string {
  return node.type === "Literal" ? String(node.value) : String(node.name);
}

function contentChildren(node: MdxNode): MdxNode[] {
  return (node.children ?? []).flatMap((child) => (child.type === "paragraph" && child.children?.every((c) => isJsx(c) || isBlank(c)) ? (child.children ?? []) : [child])).filter((child) => !isBlank(child));
}

function withoutQuoteMarkers(raw: string, depth: number): string {
  if (depth === 0) return raw;
  return raw
    .split(/\r\n?|\n/)
    .map((line, index) => {
      if (index === 0) return line;
      let end = 0;
      for (let seen = 0; seen < depth; seen++) {
        const marker = /^[ \t]*>[ \t]?/.exec(line.slice(end));
        if (!marker) break;
        end += marker[0].length;
      }
      return " ".repeat(end) + line.slice(end);
    })
    .join("\n");
}

function pipeProps(options: ValidateOptions, node: MdxNode, entry: RegistryEntry, at: string, source: string, quoteDepth: number): Record<string, unknown> {
  const children = node.children ?? [];
  const first = children[0]?.position?.start;
  const last = children.at(-1)?.position?.end;
  const raw = first?.offset !== undefined && last?.offset !== undefined ? withoutQuoteMarkers(source.slice(first.offset, last.offset), quoteDepth) : "";
  try {
    const rows = first ? parsePipeRows(raw, first.line, first.column) : [];
    if (rows.length === 0) throw new PipeError("has no rows; separator lines like --- are skipped, so the first row must be the header or data", first?.line ?? 1, first?.column ?? 1);
    return entry.spec.fromPipe!(rows);
  } catch (error) {
    if (!(error instanceof PipeError)) throw error;
    throw new ComponentError(`${options.path}:${error.line + (options.lineOffset ?? 0)}:${error.column} <${node.name}> at ${at}: ${error.message}.${usageHint(node.name!)}`);
  }
}

export function remarkValidateComponents(options: ValidateOptions) {
  const known = Object.keys(options.registry).sort();
  let source = "";
  const visit = (node: MdxNode, quoteDepth: number) => {
    if (node.type === "mdxjsEsm" && node.data?.estree) {
      const clash = esmBindings(node.data.estree).find((binding) => Object.hasOwn(options.registry, bindingName(binding)));
      if (clash) {
        const start = clash.loc?.start;
        const at = start ? `${options.path}:${start.line + (options.lineOffset ?? 0)}:${start.column + 1}` : locate(options, node);
        throw new ComponentError(`${at} "${bindingName(clash)}" is a Muse component; an import or export cannot reuse its name.`);
      }
    }
    for (const tree of estreesOf(node)) {
      const jsx = findComponentJsx(tree);
      if (jsx) {
        const start = jsx.loc?.start;
        const at = start ? `${options.path}:${start.line + (options.lineOffset ?? 0)}:${start.column + 1}` : locate(options, node);
        const name = jsxName((jsx.openingElement as EstreeNode).name as EstreeNode);
        throw new ComponentError(`${at} <${name}> inside a {...} expression is not checked; write it as a tag in the document instead.`);
      }
    }
    if (isJsx(node) && node.name && isComponentName(node.name)) {
      const at = locate(options, node);
      const entry = Object.hasOwn(options.registry, node.name) ? options.registry[node.name] : undefined;
      if (Object.hasOwn(RETIRED_PARTS, node.name)) throw new ComponentError(`${at} <${node.name}> was removed. ${RETIRED_PARTS[node.name]}`);
      if (!entry) throw new ComponentError(`${at} Unknown component <${node.name}>. Known components: ${known.join(", ")}.`);
      const reserved = (node.attributes ?? []).find((attribute) => attribute.name?.startsWith("__muse"));
      if (reserved) throw new ComponentError(`${at} <${node.name}>: ${reserved.name} is reserved for Muse.`);
      const payload: MusePayload = { at };
      if (entry.spec.children === "pipe" && contentChildren(node).length > 0) {
        payload.pipe = pipeProps(options, node, entry, at, source, quoteDepth);
        node.children = [];
      }
      const allowed = allowedChildren(entry.spec.children);
      const children = contentChildren(node);
      if (allowed === "none" && children.length > 0) {
        throw new ComponentError(`${at} <${node.name}> takes no children; found ${describe(children[0])} at ${locate(options, children[0])}.${usageHint(node.name)}`);
      }
      if (Array.isArray(allowed)) {
        const wrong = children.find((child) => !(isJsx(child) && child.name && allowed.includes(child.name)));
        if (wrong) {
          throw new ComponentError(`${locate(options, wrong)} <${node.name}> at ${at} only takes ${allowed.map((n) => `<${n}>`).join(", ")}; found ${describe(wrong)}.${usageHint(node.name)}`);
        }
      }
      const token = `${nonce}:${options.payloads.size}`;
      if (options.payloads.has(token)) throw new ComponentError(`${at} <${node.name}>: internal render token reused.`);
      options.payloads.set(token, payload);
      node.attributes = [...(node.attributes ?? []), { type: "mdxJsxAttribute", name: MUSE_PROP, value: token }];
    }
    for (const child of node.children ?? []) visit(child, quoteDepth + (node.type === "blockquote" ? 1 : 0));
  };
  const nonce = crypto.randomUUID();
  return (tree: MdxNode, file: { value: unknown }) => {
    source = String(file.value).replace(/^\uFEFF/, "");
    visit(tree, 0);
  };
}

function describe(node: MdxNode): string {
  return isJsx(node) && node.name ? `<${node.name}>` : node.type === "paragraph" || node.type === "text" ? "text" : node.type;
}

function formatIssues(issues: z.core.$ZodIssue[]): string {
  return issues.map((issue) => `${issue.path.length > 0 ? `${issue.path.join(".")}: ` : ""}${issue.message}`).join("; ");
}

function childLabel(child: ReactNode, names: Map<unknown, string>): string {
  if (isValidElement(child)) return names.has(child.type) ? `<${names.get(child.type)}>` : `<${typeof child.type === "string" ? child.type : "element"}>`;
  return typeof child === "string" || typeof child === "number" ? "text" : typeof child;
}

function checkChildren(name: string, rule: RegistryEntry["spec"]["children"], children: ReactNode, names: Map<unknown, string>): { children: ReactNode; error?: string } {
  const allowed = allowedChildren(rule);
  if (allowed === "any") return { children };
  let snapshot: ReturnType<typeof Children.toArray>;
  try {
    snapshot = Children.toArray(children);
  } catch (error) {
    return { children, error: `<${name}> cannot read its children: ${error instanceof Error ? error.message : String(error)}` };
  }
  const items = snapshot.filter((child) => !(typeof child === "string" && child.trim() === ""));
  if (allowed === "none") return { children: snapshot, error: items.length > 0 ? `<${name}> takes no children; found ${childLabel(items[0], names)}` : undefined };
  const wrong = items.find((child) => !(isValidElement(child) && allowed.includes(names.get(child.type) ?? "")));
  return { children: snapshot, error: wrong === undefined ? undefined : `<${name}> only takes ${allowed.map((n) => `<${n}>`).join(", ")}; found ${childLabel(wrong, names)}` };
}

export function bindComponents(registry: Record<string, RegistryEntry>, payloads: Map<string, MusePayload>, onRender?: (name: string, props: Record<string, unknown>) => void) {
  const names = new Map<unknown, string>();
  const bound = Object.fromEntries(
    Object.entries(registry).map(([name, { spec, render }]) => {
      const Bound = (props: Record<string, unknown> & { children?: ReactNode }) => {
        const { [MUSE_PROP]: token, children, ...rest } = props;
        const payload = typeof token === "string" ? payloads.get(token) : undefined;
        const where = payload?.at ?? name;
        if (!payload) throw new ComponentError(`${where} <${name}> was not placed by the document, so it cannot be checked.`);
        const reserved = Object.keys(rest).find((key) => key.startsWith(MUSE_PROP));
        if (reserved) throw new ComponentError(`${where} <${name}>: ${reserved} is reserved for Muse.`);
        if (payload.pipe) {
          const both = Object.keys(payload.pipe).find((key) => Object.hasOwn(rest, key));
          if (both) throw new ComponentError(`${where} <${name}>: ${both} is given both as a prop and by the pipe rows; use one`);
          Object.assign(rest, payload.pipe);
        }
        const checked = checkChildren(name, spec.children, children, names);
        if (checked.error) throw new ComponentError(`${where} ${checked.error}`);
        const parsed = spec.props.safeParse(rest);
        if (!parsed.success) throw new ComponentError(`${where} <${name}>: ${formatIssues(parsed.error.issues)}.${usageHint(name)}`);
        onRender?.(name, parsed.data as Record<string, unknown>);
        return createElement(render as never, { ...(parsed.data as object), children: checked.children } as never);
      };
      Bound.displayName = `Muse(${name})`;
      names.set(Bound, name);
      return [name, Bound as ComponentType<Record<string, unknown>>];
    }),
  );
  return bound;
}
