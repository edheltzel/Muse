import { createElement, type ReactNode } from "react";
import type { z } from "zod";

import { allowedChildren, type RegistryEntry } from "./define";

export const LOCATION_PROP = "__museAt";

interface Point {
  line: number;
  column: number;
}

interface MdxNode {
  type: string;
  name?: string | null;
  value?: string;
  attributes?: { type: string; name?: string; value?: unknown }[];
  children?: MdxNode[];
  position?: { start: Point };
}

export interface ValidateOptions {
  registry: Record<string, RegistryEntry>;
  path: string;
  lineOffset?: number;
}

export class ComponentError extends Error {
  override name = "ComponentError";
}

const isJsx = (node: MdxNode) => node.type === "mdxJsxFlowElement" || node.type === "mdxJsxTextElement";
const isComponentName = (name: string) => /^[A-Z]/.test(name) || name.includes(".");
const isBlank = (node: MdxNode) => node.type === "text" && !node.value?.trim();

export function locate(options: ValidateOptions, node: MdxNode): string {
  const start = node.position?.start;
  return start ? `${options.path}:${start.line + (options.lineOffset ?? 0)}:${start.column}` : options.path;
}

function contentChildren(node: MdxNode): MdxNode[] {
  return (node.children ?? []).flatMap((child) => (child.type === "paragraph" && child.children?.every((c) => isJsx(c) || isBlank(c)) ? (child.children ?? []) : [child])).filter((child) => !isBlank(child));
}

export function remarkValidateComponents(options: ValidateOptions) {
  const known = Object.keys(options.registry).sort();
  const visit = (node: MdxNode) => {
    if (isJsx(node) && node.name && isComponentName(node.name)) {
      const at = locate(options, node);
      const entry = options.registry[node.name];
      if (!entry) throw new ComponentError(`${at} Unknown component <${node.name}>. Known components: ${known.join(", ")}.`);
      const allowed = allowedChildren(entry.spec.children);
      const children = contentChildren(node);
      if (allowed === "none" && children.length > 0) {
        throw new ComponentError(`${at} <${node.name}> takes no children; found ${describe(children[0])} at ${locate(options, children[0])}.`);
      }
      if (Array.isArray(allowed)) {
        const wrong = children.find((child) => !(isJsx(child) && child.name && allowed.includes(child.name)));
        if (wrong) {
          throw new ComponentError(`${locate(options, wrong)} <${node.name}> at ${at} only takes ${allowed.map((n) => `<${n}>`).join(", ")}; found ${describe(wrong)}.`);
        }
      }
      node.attributes = [...(node.attributes ?? []), { type: "mdxJsxAttribute", name: LOCATION_PROP, value: at }];
    }
    for (const child of node.children ?? []) visit(child);
  };
  return (tree: MdxNode) => visit(tree);
}

function describe(node: MdxNode): string {
  return isJsx(node) && node.name ? `<${node.name}>` : node.type === "paragraph" || node.type === "text" ? "text" : node.type;
}

function formatIssues(issues: z.core.$ZodIssue[]): string {
  return issues.map((issue) => `${issue.path.length > 0 ? `${issue.path.join(".")}: ` : ""}${issue.message}`).join("; ");
}

export function bindComponents(registry: Record<string, RegistryEntry>) {
  return Object.fromEntries(
    Object.entries(registry).map(([name, { spec, render }]) => {
      const Bound = (props: Record<string, unknown> & { children?: ReactNode }) => {
        const { [LOCATION_PROP]: at, children, ...rest } = props;
        const parsed = spec.props.safeParse(rest);
        if (!parsed.success) throw new ComponentError(`${typeof at === "string" ? at : name} <${name}>: ${formatIssues(parsed.error.issues)}`);
        return createElement(render as never, { ...(parsed.data as object), children } as never);
      };
      Bound.displayName = `Muse(${name})`;
      return [name, Bound];
    }),
  );
}
