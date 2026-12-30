import { renderMermaidSVG } from "beautiful-mermaid";
import { Figure } from "../../design/patterns/react/document";
import { diagramTools } from "../../skills/do-muse/tools/interactive-plan/diagram-client";
import type { DiagramNode } from "../../skills/do-muse/tools/interactive-plan/anchoring";

const ARROW_START = /^(?:<?--|<?==|-\.)/;

function normalizeFlowchart(source: string): string {
  let out = "";
  let depth = 0;
  let quote = "";
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quote) {
      if (char === quote) quote = "";
    } else if (char === '"' || char === "`" || char === "|") {
      quote = char;
    } else if ("([{".includes(char)) {
      depth++;
    } else if (")]}".includes(char)) {
      depth = Math.max(0, depth - 1);
    } else if (depth === 0 && char === ";") {
      out += "\n";
      continue;
    } else if (depth === 0 && /\w/.test(source[i - 1] ?? "") && ARROW_START.test(source.slice(i, i + 3))) {
      out += " ";
    }
    out += char;
  }
  return out;
}

function svgFor(source: string, bg: string, fg: string): string {
  const flowchart = /^\s*(?:graph|flowchart)\b/.test(source);
  return renderMermaidSVG(flowchart ? normalizeFlowchart(source) : source, { bg, fg, font: "Arial" });
}

function image(svg: string) {
  return "data:image/svg+xml;base64," + Buffer.from(svg.replace(/^\s*@import [^\n]+$/gm, "")).toString("base64");
}

const unescape = (text: string) => text.replace(/&(lt|gt|quot|#39|amp);/g, (_, name) => ({ lt: "<", gt: ">", quot: '"', "#39": "'", amp: "&" })[name as "lt"]);

function boxOf(shape: string, width: number, height: number): DiagramNode["box"] {
  const number = (name: string) => Number(shape.match(new RegExp(`\\s${name}="(-?[\\d.]+)"`))?.[1]);
  const points = [...(shape.match(/\spoints="([^"]+)"/)?.[1] ?? "").matchAll(/(-?[\d.]+)[ ,]+(-?[\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)]);
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const radius = [number("rx") || number("r"), number("ry") || number("r")];
  const box = points.length
    ? [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)]
    : shape.startsWith("<rect") ? [number("x"), number("y"), number("width"), number("height")]
    : [number("cx") - radius[0], number("cy") - radius[1], 2 * radius[0], 2 * radius[1]];
  if (!box.every(Number.isFinite)) return undefined;
  return [box[0] / width, box[1] / height, box[2] / width, box[3] / height].map((part) => Number(part.toFixed(4))) as DiagramNode["box"];
}

/** The parts of the diagram a reader can comment on, the whole diagram first. */
function nodesOf(svg: string, caption: string): DiagramNode[] {
  const [, width, height] = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/) ?? [];
  const nodes = [...svg.matchAll(/<g class="[^"]*" data-id="([^"]*)" data-label="([^"]+)"[^>]*>\s*(<(?:rect|polygon|circle|ellipse)[^>]*>)?/g)];
  return [
    { id: "", label: caption },
    ...nodes.map(([, id, label, shape]) => ({ id: unescape(id), label: unescape(label).replace(/\s+/g, " ").trim(), box: shape ? boxOf(shape, Number(width), Number(height)) : undefined })),
  ];
}

export default function Mermaid({ caption, source, id }: { caption: string; source: string; id?: string }) {
  let images;
  let nodes: DiagramNode[] = [];
  try {
    const svg = svgFor(source, "#fffefa", "#121210");
    images = [image(svg), image(svgFor(source, "#0d0d0c", "#eceadf"))];
    nodes = nodesOf(svg, caption);
  } catch {
    images = undefined;
  }
  return (
    <Figure caption={caption} id={id}>
      {images && <div className="muse-diagram" data-muse-diagram-root="" data-muse-nodes={JSON.stringify(nodes)}>
        <div className="muse-diagram-tools" hidden>
          {diagramTools.map(([action, label]) => <button type="button" data-zoom={action} key={action}>{label}</button>)}
          <button type="button" data-expand="" aria-expanded="false">Expand</button>
        </div>
        <div className="muse-diagram-view" role="region" aria-label={caption} tabIndex={0}>
          <img src={images[0]} className="diagram-light" alt={caption} draggable={false} />
          <img src={images[1]} className="diagram-dark" alt={caption} draggable={false} />
        </div>
      </div>}
      <details open={!images}><summary>{images ? "Diagram source" : "Diagram unavailable. View source"}</summary><pre>{source}</pre></details>
    </Figure>
  );
}
