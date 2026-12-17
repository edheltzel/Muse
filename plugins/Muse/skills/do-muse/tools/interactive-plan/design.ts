import { readFile } from "node:fs/promises";
import { join } from "node:path";

/** Muse-shipped default. Do not copy this file into the user's project or home. */
export const SHIPPED_DESIGN_MD = join(import.meta.dir, "../../../../DESIGN.md");

export type DesignColors = {
  primary: string;
  [token: string]: string;
};

const HEX_COLOR = /^#(?:[0-9A-Fa-f]{3,4}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/;

/**
 * Muse's own rendered chrome always uses the shipped Poncho DESIGN.md.
 * A DESIGN.md in the project cwd or in ~/.agents governs pages an agent
 * authors with the templates; it never recolours Muse's plan pages, so
 * rendered output does not depend on where the command was run from.
 */
export async function loadShippedDesignColors(): Promise<DesignColors> {
  return parseDesignColors(await readFile(SHIPPED_DESIGN_MD, "utf8"));
}

export function parseDesignColors(markdown: string): DesignColors {
  const frontmatter = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!frontmatter) throw new Error("DESIGN.md is missing YAML frontmatter");

  const colors: Record<string, string> = {};
  let inColors = false;
  for (const line of frontmatter[1].split(/\r?\n/)) {
    if (/^colors:\s*$/.test(line)) {
      inColors = true;
      continue;
    }
    if (!inColors) continue;
    if (/^\S/.test(line)) break;
    const match = line.match(/^\s+([\w-]+):\s*["']?(#[0-9A-Fa-f]+)["']?\s*$/);
    if (match) colors[match[1]] = match[2];
  }

  const primary = colors.primary;
  if (!primary) throw new Error("DESIGN.md colors.primary is required");
  if (!HEX_COLOR.test(primary)) throw new Error("DESIGN.md colors.primary must be a hex color");
  return { ...colors, primary };
}
