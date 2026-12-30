import type { ReactNode } from "react";
import type { z } from "zod";

import { blockSeed, resolveId } from "../../design/patterns/document";
import { useReviewPage } from "../review-context";
import type spec from "./schema";

export default function Approve({ id, label, children }: z.infer<typeof spec.props> & { children?: ReactNode }) {
  const page = useReviewPage();
  const bid = resolveId("approve", id, blockSeed(label));
  return (
    <section className="muse-part" id={bid} data-block-id={bid} data-block="approve" aria-label={page.plain(label)}>
      <p className="muse-part__title">{label}</p>
      <div className="muse-part__body">{children}</div>
      <p className="muse-part__note">
        {page.live ? <a href="#muse-review-panel">Go to approval</a> : <>To approve, open this file with <code>muse open</code>.</>}
      </p>
    </section>
  );
}
