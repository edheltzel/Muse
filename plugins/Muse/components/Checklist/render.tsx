import type { z } from "zod";

import { blockSeed, resolveId } from "../../design/patterns/document";
import { claimReviewId, Policy, useReviewPage } from "../review-context";
import type spec from "./schema";

export default function Checklist({ id, label, items }: z.infer<typeof spec.props>) {
  const page = useReviewPage();
  const bid = resolveId("checklist", id, blockSeed(label));
  return (
    <fieldset className="muse-part" id={bid} data-block-id={bid} data-block="checklist">
      <legend className="muse-part__title">{label}</legend>
      {items.map((item) => {
        claimReviewId(page, item.id);
        page.parts.checks.push({ id: item.id, label: page.plain(item.label), required: item.required });
        const checked = Object.hasOwn(page.data.checklist, item.id) && page.data.checklist[item.id];
        return (
          <div className="muse-part__row" key={item.id}>
            <label className="muse-part__choice">
              <input type="checkbox" name={item.id} data-check={item.id} defaultChecked={checked} disabled={!page.live} autoComplete="off" />
              <span>{item.label} <Policy required={item.required} /></span>
            </label>
            {page.live ? <p className="muse-part__saved" role="status" data-saved={item.id} /> : null}
          </div>
        );
      })}
    </fieldset>
  );
}
