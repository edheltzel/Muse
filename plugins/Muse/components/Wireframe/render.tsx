import { Figure } from "../../design/patterns/react/document";
import { serializeRawHtml } from "../../skills/do-muse/tools/interactive-plan/raw-html-policy";

export default function Wireframe({ caption, id, html }: { caption: string; id?: string; html: string }) {
  return (
    <Figure id={id} caption={caption}>
      <div className="muse-wireframe" inert dangerouslySetInnerHTML={{ __html: serializeRawHtml(html) }} />
    </Figure>
  );
}
