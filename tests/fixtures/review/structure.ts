import remarkMdx from "remark-mdx";
import remarkParse from "remark-parse";
import { unified } from "unified";

interface Node {
  type: string;
  name?: string;
  url?: string;
  depth?: number;
  value?: string;
  identifier?: string;
  children?: Node[];
}

const BLOCKS = new Set([
  "list",
  "listItem",
  "blockquote",
  "heading",
  "thematicBreak",
  "table",
  "code",
  "definition",
  "mdxjsEsm",
  "paragraph",
]);

export function structure(source: string, tag: string): string[] | null {
  let tree: Node;
  try {
    tree = unified().use(remarkParse).use(remarkMdx).parse(source) as unknown as Node;
  } catch {
    return null;
  }
  const definitions = new Map<string, string>();
  const collect = (node: Node): void => {
    if (node.type === "definition" && node.identifier) definitions.set(node.identifier, node.url ?? "");
    for (const child of node.children ?? []) collect(child);
  };
  collect(tree);
  const out: string[] = [];
  const walk = (node: Node): boolean => {
    if (node.name === tag) return false;
    const mark = out.length;
    let label = "";
    if (node.type === "heading") label = "heading:" + node.depth;
    else if (node.type === "code" || node.type === "mdxjsEsm") label = node.type + ":" + node.value;
    else if (node.type === "link" || node.type === "image") label = node.type + ":" + node.url;
    else if (node.type === "linkReference" || node.type === "imageReference")
      label = node.type + ":" + (definitions.get(node.identifier ?? "") ?? "?");
    else if (node.type === "definition") label = "definition:" + node.url;
    else if (BLOCKS.has(node.type)) label = node.type;
    if (label) out.push(label);
    let removedComponent = false;
    for (const child of node.children ?? []) if (!walk(child)) removedComponent = true;
    const onlyComponents = (node.children ?? []).every(
      (child) => child.name === tag || (child.type === "text" && !(child.value ?? "").trim()),
    );
    if (node.type === "paragraph" && removedComponent && onlyComponents && out.length === mark + 1) out.pop();
    return true;
  };
  walk(tree);
  return out;
}
