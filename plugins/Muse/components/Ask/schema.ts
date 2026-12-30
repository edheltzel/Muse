import { z } from "zod";

import { defineComponent, id, PipeError, text } from "../define";
import { reviewId, reviewRow, uniqueIds } from "../review-rows";

const item = z.strictObject({
  id: reviewId,
  prompt: text,
  required: z.boolean().default(false),
  options: z.array(text).min(2).optional(),
});

export default defineComponent({
  name: "Ask",
  family: "muse",
  summary: "Questions for the reviewer, answered in the page and saved in the file.",
  props: z.strictObject({ label: text, items: z.array(item).min(1).refine(uniqueIds, "ids must be unique"), id }),
  children: "pipe",
  block: true,
  fromPipe: (rows) => ({
    items: rows.map((row) => {
      const { extra, text: prompt, ...rest } = reviewRow(row, "id | Question | required | Option A; Option B", 4);
      if (!extra?.text) return { ...rest, prompt };
      const options = extra.text.split(";").map((option) => option.trim()).filter(Boolean);
      if (options.length < 2 || new Set(options).size !== options.length) {
        throw new PipeError("choices need at least two different options, separated by ;", extra.line, extra.column);
      }
      return { ...rest, prompt, options };
    }),
  }),
});
