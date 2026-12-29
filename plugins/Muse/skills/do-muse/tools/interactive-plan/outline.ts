import { collectHtmlIds } from "./schema";
import { escapeHtml } from "./shared";

export interface OutlineEntry {
  id: string;
  title: string;
}

const MIN_SECTIONS = 3;
const decode = (text: string) => text.replace(/&(lt|gt|quot|#x27|#39|amp);/g, (_, name: string) => ({ lt: "<", gt: ">", quot: '"', "#x27": "'", "#39": "'", amp: "&" })[name]!);

/** Gives each `##` heading an id and lists them. `plain` turns the anchors of review marks back into text. */
export function addOutline(html: string, plain: (text: string) => string): { html: string; entries: OutlineEntry[] } {
  const taken = new Set(collectHtmlIds(html));
  const entries: OutlineEntry[] = [];
  const next = html.replace(/<h2>([\s\S]*?)<\/h2>/g, (_, inner: string) => {
    const title = plain(decode(inner.replace(/<[^>]+>/g, ""))).replace(/\s+/g, " ").trim();
    const slug = "section-" + (title.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "") || "untitled");
    let id = slug;
    for (let n = 2; taken.has(id); n += 1) id = `${slug}-${n}`;
    taken.add(id);
    entries.push({ id, title });
    return `<h2 id="${escapeHtml(id)}">${inner}</h2>`;
  });
  return { html: next, entries };
}

/** Plain links, so it works without scripts. */
export function outlineHtml(entries: OutlineEntry[], live: boolean): string {
  if (entries.length < MIN_SECTIONS) return "";
  const links = entries.map(({ id, title }) => `<li><a href="#${escapeHtml(encodeURIComponent(id))}">${escapeHtml(title)}</a></li>`).join("");
  return `<nav class="muse-outline" aria-label="Contents"${live ? " data-outline" : ""}><details open><summary>Contents</summary><ol>${links}</ol></details></nav>`;
}
