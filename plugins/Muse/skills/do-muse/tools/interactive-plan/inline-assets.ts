import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parse, type DefaultTreeAdapterTypes } from "parse5";

import { MERMAID_VERSION, fontFaceCss, readFontNotices } from "./assets";
import { diagramScript, diagramTools } from "./diagram-client";
import { shipped } from "./shipped";

const ASSETS = join(import.meta.dir, "assets");
const comment = (text: string) => `/*\n${text.trim().replaceAll("*/", "* /")}\n*/\n`;

const tools = `<div class="muse-diagram-tools" hidden>${diagramTools.map(([action, label]) => `<button type="button" data-zoom="${action}">${label}</button>`).join("")}<button type="button" data-expand aria-expanded="false">Expand</button></div>`;

/** `data-muse-inline` marks the places in a deck that Muse fills. What was there before is replaced, so it can run again. */
function fill(html: string, tag: "style" | "script", name: string, content: string): string {
  const place = new RegExp(`<${tag} data-muse-inline="${name}">[\\s\\S]*?</${tag}>`, "g");
  if (!place.test(html)) throw new Error(`The deck has no <${tag} data-muse-inline="${name}"></${tag}>. Start from templates/slide-deck.html.`);
  return html.replace(place, () => `<${tag} data-muse-inline="${name}">\n${content}\n</${tag}>`);
}

type Element = DefaultTreeAdapterTypes.Element;

/** Every element, those in a `<template>` included. */
function elementsOf(node: DefaultTreeAdapterTypes.Node): Element[] {
  const inside = "content" in node ? elementsOf(node.content) : "childNodes" in node ? node.childNodes.flatMap(elementsOf) : [];
  return "tagName" in node ? [node, ...inside] : inside;
}

const attribute = (node: Element, name: string) => node.attrs.find((item) => item.name === name)?.value;
const IN_STYLE = /(?:@import\s+|url\(\s*)(?:url\(\s*)?["']?((?:https?:)?\/\/[^"')\s;]+)/gi;
const IN_SCRIPT = /(?:\bfrom\s*|\bimport\s*\(?\s*|\bfetch\s*\(\s*|\bimportScripts\s*\(\s*|\.src\s*=\s*)["'`]((?:https?:)?\/\/[^"'`\s]+)/gi;
const IN_ATTRIBUTE = /(?:^|[\s,])((?:https?:)?\/\/[^\s,]+)/gi;
const LOADING = new Set(["src", "srcset", "poster", "data", "background"]);

/** The addresses a deck would load from the network. Links that a reader clicks do not count, and neither does code shown on a slide. */
export function remoteAssets(html: string): string[] {
  const found: string[] = [];
  const read = (text: string, pattern: RegExp) => { for (const match of text.trim().matchAll(pattern)) found.push(match[1]); };
  for (const node of elementsOf(parse(html))) {
    const text = node.tagName === "style" || node.tagName === "script" ? node.childNodes.map((child) => ("value" in child ? child.value : "")).join("") : "";
    if (text && attribute(node, "data-muse-inline") === undefined) read(text, node.tagName === "style" ? IN_STYLE : IN_SCRIPT);
    const linked = ["link", "image", "use"].includes(node.tagName) && !/\b(?:canonical|author|license)\b/i.test(attribute(node, "rel") ?? "");
    for (const { name, value } of node.attrs) {
      if (name === "style") read(value, IN_STYLE);
      else if (LOADING.has(name) || (name === "href" && linked)) read(value, IN_ATTRIBUTE);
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
  const [faces, notices] = await Promise.all([fontFaceCss(), readFontNotices()]);
  const drawn = elementsOf(parse(html)).some((node) => (attribute(node, "class") ?? "").split(/\s+/).includes("mermaid"));
  let filled = fill(html, "style", "fonts", notices.map(({ text }) => comment(text)).join("") + faces);
  filled = fill(filled, "style", "diagram-viewer", shipped("design/diagram-viewer.css").trim());
  filled = fill(filled, "script", "diagram-viewer", diagramScript);
  filled = fill(filled, "script", "mermaid", drawn ? await mermaid() : "");
  return filled.replace(/<div class="muse-diagram-tools"[^>]*>[\s\S]*?<\/div>/g, () => tools);
}
