import type { z } from "zod";

import { blockSeed, resolveId } from "../../design/patterns/document";
import { askedOf, claimReviewId, Policy, savedAnswer, useReviewPage } from "../review-context";
import type spec from "./schema";

export default function Ask({ id, label, items }: z.infer<typeof spec.props>) {
  const page = useReviewPage();
  const bid = resolveId("ask", id, blockSeed(label));
  return (
    <section className="muse-part" id={bid} data-block-id={bid} data-block="ask" aria-label={page.plain(label)}>
      <p className="muse-part__title">{label}</p>
      {items.map((item) => {
        claimReviewId(page, item.id);
        const options = item.options?.map(page.plain);
        const question = { id: item.id, prompt: page.plain(item.prompt), required: item.required, options };
        page.parts.questions.push(question);
        const saved = savedAnswer(page.data, question);
        const old = saved === undefined && Object.hasOwn(page.data.answers, item.id) ? page.data.answers[item.id] : undefined;
        const outdated = old ? <p className="muse-part__note">{options && !options.includes(old) ? "Saved answer is no longer an option" : "The question or its options changed after this answer"}: {old}</p> : null;
        const heading = <><span>{item.prompt}</span> <Policy required={item.required} /></>;
        const status = page.live ? <p className="muse-part__saved" role="status" data-saved={item.id} /> : null;
        if (!item.options || !options) {
          return (
            <div className="muse-part__row" key={item.id}>
              <label className="muse-part__question">
                <span>{heading}</span>
                <textarea rows={2} name={item.id} data-answer={item.id} data-asked={askedOf(question)} defaultValue={saved} disabled={!page.live} autoComplete="off" />
              </label>
              {outdated}
              {status}
            </div>
          );
        }
        return (
          <fieldset className="muse-part__row" key={item.id}>
            <legend>{heading}</legend>
            {item.options.map((option, index) => (
              <label className="muse-part__choice" key={index}>
                <input type="radio" name={item.id} value={options[index]} data-answer={item.id} data-asked={askedOf(question)} defaultChecked={saved === options[index]} disabled={!page.live} autoComplete="off" />
                <span>{option}</span>
              </label>
            ))}
            {outdated}
            {page.live ? (
              <label className="muse-part__question muse-part__why">
                <span>Why? <Policy required={false} /></span>
                <textarea rows={1} data-why={item.id} data-asked={askedOf(question)} defaultValue={Object.hasOwn(page.data.decisions, item.id) ? page.data.decisions[item.id].why : undefined} autoComplete="off" />
              </label>
            ) : null}
            {status}
          </fieldset>
        );
      })}
    </section>
  );
}
