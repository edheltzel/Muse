import { z } from "zod";

import { defineComponent, id, text } from "../define";

export default defineComponent({
  name: "Diff",
  family: "poncho",
  summary: "A unified diff with added and removed lines marked by sign and by ins and del.",
  props: z.strictObject({
    patch: z.string().min(1),
    file: text.optional(),
    id,
  }),
  children: "none",
  block: true,
});
