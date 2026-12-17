import type { ComponentType } from "react";
import { z } from "zod";

export type Family = "poncho" | "recipe" | "muse";
export type ChildrenRule = "none" | "markdown" | "pipe" | `only:${string}`;

export interface PipeCell {
  text: string;
  chip?: { tone: ChipTone; label: string };
  line: number;
  column: number;
}

export interface PipeRow {
  cells: PipeCell[];
  line: number;
  column: number;
}

export class PipeError extends Error {
  constructor(
    message: string,
    readonly line: number,
    readonly column: number,
  ) {
    super(message);
  }
}

export interface ComponentSpec<Props extends z.ZodObject = z.ZodObject> {
  name: string;
  family: Family;
  summary: string;
  props: Props;
  children: ChildrenRule;
  block: boolean;
  fromPipe?: (rows: PipeRow[]) => Record<string, unknown>;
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
  if (rule === "none" || rule === "pipe") return "none";
  return rule.slice("only:".length).split(",").map((name) => name.trim());
}

export const CHIP_TONES = ["ok", "warn", "info", "stop", "neutral"] as const;
export type ChipTone = (typeof CHIP_TONES)[number];

export const id = z.string().min(1).optional();
export const text = z.string().min(1).refine((value) => value.trim() !== "", "must not be blank");
