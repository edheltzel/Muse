import { access } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import { unified } from "unified";

import { frontmatterLineCount, parseFrontmatter } from "./mdx-loader";
import { prepareReview, reviewTitle } from "./review-render";

interface Node {
  type: string;
  name?: string | null;
  depth?: number;
  value?: string;
  url?: string;
  identifier?: string;
  children?: Node[];
  position?: { start: { line: number } };
}

export interface Problem {
  line: number;
  message: string;
}

/** Sections of a PR walkthrough, in the order a reviewer needs them. */
export const SECTIONS = ["Problem", "Before and after", "Changed files", "Architecture", "Checks already run", "Checks left to do", "Known limits", "Open questions"];
/** Sections that make claims about the code. */
const CLAIMS = new Set(["Problem", "Before and after", "Architecture", "Known limits"]);
const NONE = /^none\b/i;

const find = (node: Node, test: (node: Node) => boolean): Node[] => [...(test(node) ? [node] : []), ...(node.children ?? []).flatMap((child) => find(child, test))];
const part = (nodes: Node[], ...names: string[]) => nodes.some((node) => find(node, ({ name }) => names.includes(name ?? "")).length > 0);

/** Lets a reviewer rely on a walkthrough: every section is there, and every claim leads to a file. */
export async function checkWalkthrough(source: string, file: string): Promise<Problem[]> {
  // The page may be under review. Comments in it are not part of its text.
  const { source: plain, view } = prepareReview(source);
  const { body } = parseFrontmatter(plain);
  const offset = frontmatterLineCount(plain, body);
  const rawText = (node: Node): string => node.value ?? (node.children ?? []).map(rawText).join("");
  const textOf = (node: Node) => reviewTitle(rawText(node), view);
  const tree = unified().use(remarkParse).use(remarkMdx).parse(body) as unknown as Node;
  const problems: Problem[] = [];
  const report = (node: Node | undefined, message: string) => problems.push({ line: (node?.position?.start.line ?? 1) + offset, message });

  const blocks = tree.children ?? [];
  const headings = blocks.filter((node) => node.type === "heading" && node.depth === 2);
  const names = headings.map((node) => textOf(node).trim());
  for (const name of SECTIONS) if (!names.includes(name)) report(undefined, `The section "## ${name}" is missing`);
  const known = names.filter((name) => SECTIONS.includes(name));
  if (known.join() !== SECTIONS.filter((name) => known.includes(name)).join()) report(headings[0], `Put the sections in this order: ${SECTIONS.join(", ")}`);

  const intro = blocks.slice(0, headings.length ? blocks.indexOf(headings[0]) : blocks.length).map(textOf).join("\n");
  if (!/Made from commit [0-9a-f]{7,40}\b/.test(intro)) report(blocks[0], 'Say "Made from commit <sha>" before the first section');
  if (!/not merge authority/i.test(intro)) report(blocks[0], "Say before the first section that this is a review map, not merge authority");

  const definitions = new Map(find(tree, ({ type }) => type === "definition").map(({ identifier, url }) => [identifier, url]));
  /** Where a link goes, also when it is written as `[text][name]`. */
  const target = ({ type, url, identifier }: Node) => (type === "link" ? url : type === "linkReference" ? definitions.get(identifier) : undefined);

  for (const link of find(tree, (node) => target(node) !== undefined)) {
    const url = target(link)!;
    if (/^[a-z][a-z0-9+.-]*:|^#|^\/\//i.test(url)) continue;
    const path = resolve(dirname(file), decodeURIComponent(url.split("#")[0]));
    if (!(await access(path).then(() => true, () => false))) report(link, `The linked file does not exist: ${url}`);
  }

  for (const [i, heading] of headings.entries()) {
    const name = names[i];
    const end = headings[i + 1];
    const content = blocks.slice(blocks.indexOf(heading) + 1, end ? blocks.indexOf(end) : blocks.length);
    if (SECTIONS.includes(name) && !content.length) report(heading, `"${name}" is empty. Write "None." if there is nothing to say`);
    const statements = content.flatMap((node) => (node.type === "list" ? node.children ?? [] : node.type === "paragraph" ? [node] : []));
    if (CLAIMS.has(name)) {
      for (const node of statements) {
        const linked = find(node, (child) => { const url = target(child); return url !== undefined && !/^[a-z][a-z0-9+.-]*:|^#/i.test(url); }).length > 0;
        if (!linked && !NONE.test(textOf(node))) report(node, `This claim in "${name}" links to no file`);
      }
      if (!statements.length && content.length) report(heading, `"${name}" needs at least one sentence that links to a file`);
    }
    if (name === "Checks already run") {
      for (const node of statements) {
        if (NONE.test(textOf(node))) continue;
        const [command] = find(node, ({ type }) => type === "inlineCode");
        const result = command && textOf(node).split(textOf(command)).slice(1).join("").replace(/^[\s:,.-]+/, "");
        if (!result) report(node, "A check that was run needs its command in backticks and then its result");
      }
      if (!statements.length && content.length) report(heading, 'List each check as "- `command`: result"');
    }
    if (name === "Changed files" && content.length && !part(content, "FileTree", "Table")) report(heading, '"Changed files" needs a FileTree or a Table');
    if (name === "Checks left to do" && content.length && !part(content, "Checklist") && !content.some((node) => NONE.test(textOf(node)))) report(heading, '"Checks left to do" needs a Checklist, or "None."');
  }
  return problems.sort((a, b) => a.line - b.line);
}
