import type { ComponentType } from "react";
import { z } from "zod";

export type Family = "poncho" | "recipe" | "muse";
export type ChildrenRule = "none" | "markdown" | `only:${string}`;

export interface ComponentSpec<Props extends z.ZodObject = z.ZodObject> {
  name: string;
  family: Family;
  summary: string;
  props: Props;
  children: ChildrenRule;
  block: boolean;
}

export interface RegistryEntry {
  spec: ComponentSpec;
  render: ComponentType<never>;
}

export function defineComponent<Props extends z.ZodObject>(spec: ComponentSpec<Props>): ComponentSpec<Props> {
  return spec;
}

export function allowedChildren(rule: ChildrenRule): string[] | "any" | "none" {
  if (rule === "markdown") return "any";
  if (rule === "none") return "none";
  return rule.slice("only:".length).split(",").map((name) => name.trim());
}

export const id = z.string().min(1).optional();
export const text = z.string().min(1).refine((value) => value.trim() !== "", "must not be blank");
