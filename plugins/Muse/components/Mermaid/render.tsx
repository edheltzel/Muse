import { renderMermaidSVG } from "beautiful-mermaid";
import { Figure } from "../../design/patterns/react/document";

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

function image(source: string, bg: string, fg: string) {
  const svg = svgFor(source, bg, fg).replace(/^\s*@import [^\n]+$/gm, "");
  return "data:image/svg+xml;base64," + Buffer.from(svg).toString("base64");
}

export default function Mermaid({ caption, source, id }: { caption: string; source: string; id?: string }) {
  let images;
  try {
    images = [image(source, "#fffefa", "#121210"), image(source, "#0d0d0c", "#eceadf")];
  } catch {
    images = undefined;
  }
  return (
    <Figure caption={caption} id={id}>
      {images && <div className="muse-diagram" data-muse-diagram-root="">
        <div className="muse-diagram-tools" hidden>
          <button type="button" data-zoom="-1">Zoom out</button>
          <button type="button" data-zoom="1">Zoom in</button>
          <button type="button" data-zoom="0">Reset</button>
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
