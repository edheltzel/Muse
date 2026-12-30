import type { z } from "zod";

import { blockSeed, resolveId } from "../../design/patterns/document";
import { useReviewPage } from "../review-context";
import type spec from "./schema";

export default function Pending({ id, title }: z.infer<typeof spec.props>) {
  const page = useReviewPage();
  const bid = resolveId("pending", id, blockSeed(title));
  page.parts.pending.push(page.plain(title));
  return (
    <section className="muse-pending" id={bid} data-block-id={bid} data-block="pending" aria-label={page.plain(title)}>
      <h2>{title}</h2>
      <p>Not written yet.</p>
    </section>
  );
}
