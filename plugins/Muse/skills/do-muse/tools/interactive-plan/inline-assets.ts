import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { MERMAID_VERSION, fontFaceCss, readFontNotices } from "./assets";
import { diagramScript, diagramTools } from "./diagram-client";

const DESIGN_DIR = join(import.meta.dir, "../../../../design");
const ASSETS = join(import.meta.dir, "assets");
const comment = (text: string) => `/*\n${text.trim().replaceAll("*/", "* /")}\n*/\n`;

const tools = `<div class="muse-diagram-tools" hidden>${diagramTools.map(([action, label]) => `<button type="button" data-zoom="${action}">${label}</button>`).join("")}<button type="button" data-expand aria-expanded="false">Expand</button></div>`;

/** `data-muse-inline` marks the places in a deck that Muse fills. What was there before is replaced, so it can run again. */
function fill(html: string, tag: "style" | "script", name: string, content: string): string {
  const place = new RegExp(`<${tag} data-muse-inline="${name}">[\\s\\S]*?</${tag}>`, "g");
  if (!place.test(html)) throw new Error(`The deck has no <${tag} data-muse-inline="${name}"></${tag}>. Start from templates/slide-deck.html.`);
  return html.replace(place, () => `<${tag} data-muse-inline="${name}">\n${content}\n</${tag}>`);
}

/** The addresses a deck would load from the network. Links that a reader clicks do not count, and neither does code shown on a slide. */
export function remoteAssets(html: string): string[] {
  const own = html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(style|script) data-muse-inline="[^"]*">[\s\S]*?<\/\1>/g, "");
  const found: string[] = [];
  const outside = own.replace(/<(style|script)\b([^>]*)>([\s\S]*?)<\/\1>/gi, (_, tag: string, attributes: string, body: string) => {
    const loads = tag.toLowerCase() === "style"
      ? /(?:@import\s+|url\(\s*)(?:url\(\s*)?["']?((?:https?:)?\/\/[^"')\s;]+)/gi
      : /(?:\bfrom\s*|\bimport\s*\(?\s*|\bfetch\s*\(\s*|\bimportScripts\s*\(\s*|\.src\s*=\s*)["'`]((?:https?:)?\/\/[^"'`\s]+)/gi;
    found.push(...[...body.matchAll(loads)].map((match) => match[1]));
    return `<${tag}${attributes}>`;
  });
  for (const [element, tag] of outside.matchAll(/<([a-z][\w-]*)\b(?:"[^"]*"|'[^']*'|[^>"'])*>/gi)) {
    const name = tag.toLowerCase();
    if (name === "link" && /\brel\s*=\s*["']?(?:canonical|author|license)\b/i.test(element)) continue;
    const attributes = name === "a" ? "style" : name === "link" || name === "image" || name === "use" ? "(?:xlink:)?href|style" : "src|srcset|poster|data|style|background";
    for (const [, double, single, bare] of element.matchAll(new RegExp(`\\s(?:${attributes})\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "gi"))) {
      found.push(...[...(double ?? single ?? bare).matchAll(/(?:^|[\s,("'])((?:https?:)?\/\/[^\s,"')]+)/gi)].map((match) => match[1]));
    }
  }
  return [...new Set(found)];
}

async function mermaid(): Promise<string> {
  const [source, license] = await Promise.all([readFile(join(ASSETS, "mermaid.min.js"), "utf8"), readFile(join(ASSETS, "notices", `mermaid-${MERMAID_VERSION}-LICENSE.txt`), "utf8")]);
  // The closing tag would end the script early.
  return comment(license) + source.replaceAll("</script", "<\\/script");
}

/** Puts everything a deck needs into its file, so it works with the network off. */
export async function inlineDeck(html: string): Promise<string> {
  const remote = remoteAssets(html);
  if (remote.length) throw new Error(`The deck still loads from the network:\n${remote.map((address) => `  ${address}`).join("\n")}\nPut the content into the file, for example a picture as a data URI, and run this again.`);
  const [viewer, faces, notices] = await Promise.all([readFile(join(DESIGN_DIR, "diagram-viewer.css"), "utf8"), fontFaceCss(), readFontNotices()]);
  const drawn = /<[^>]+\bclass="[^"]*\bmermaid\b/.test(html);
  let filled = fill(html, "style", "fonts", notices.map(({ text }) => comment(text)).join("") + faces);
  filled = fill(filled, "style", "diagram-viewer", viewer.trim());
  filled = fill(filled, "script", "diagram-viewer", diagramScript);
  filled = fill(filled, "script", "mermaid", drawn ? await mermaid() : "");
  return filled.replace(/<div class="muse-diagram-tools"[^>]*>[\s\S]*?<\/div>/g, () => tools);
}
