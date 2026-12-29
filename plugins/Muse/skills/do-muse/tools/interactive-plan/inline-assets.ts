import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { diagramScript, diagramTools } from "./diagram-client";

const DESIGN_DIR = join(import.meta.dir, "../../../../design");

const tools = `<div class="muse-diagram-tools" hidden>${diagramTools.map(([action, label]) => `<button type="button" data-zoom="${action}">${label}</button>`).join("")}<button type="button" data-expand aria-expanded="false">Expand</button></div>`;

/** `data-muse-inline` marks the places in a deck that Muse fills. What was there before is replaced, so it can run again. */
function fill(html: string, tag: "style" | "script", name: string, content: string): string {
  const place = new RegExp(`<${tag} data-muse-inline="${name}">[\\s\\S]*?</${tag}>`, "g");
  if (!place.test(html)) throw new Error(`The deck has no <${tag} data-muse-inline="${name}"></${tag}>. Start from templates/slide-deck.html.`);
  return html.replace(place, () => `<${tag} data-muse-inline="${name}">\n${content}\n</${tag}>`);
}

/** Puts everything a deck needs into its file. */
export async function inlineDeck(html: string): Promise<string> {
  const viewer = await readFile(join(DESIGN_DIR, "diagram-viewer.css"), "utf8");
  const filled = fill(fill(html, "style", "diagram-viewer", viewer.trim()), "script", "diagram-viewer", diagramScript);
  return filled.replace(/<div class="muse-diagram-tools"[^>]*>[\s\S]*?<\/div>/g, () => tools);
}
