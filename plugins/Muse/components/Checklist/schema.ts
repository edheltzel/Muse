import { z } from "zod";

import { defineComponent, id, text } from "../define";
import { reviewId, reviewRow, uniqueIds } from "../review-rows";

const item = z.strictObject({ id: reviewId, label: text, required: z.boolean().default(false) });

export default defineComponent({
  name: "Checklist",
  family: "muse",
  summary: "Items the reviewer ticks off in the page, saved in the file.",
  props: z.strictObject({ label: text, items: z.array(item).min(1).refine(uniqueIds, "ids must be unique"), id }),
  children: "pipe",
  block: true,
  fromPipe: (rows) => ({
    items: rows.map((row) => {
      const { id, text, required } = reviewRow(row, "id | Item | required", 3);
      return { id, label: text, required };
    }),
  }),
});
