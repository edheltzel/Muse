import { z } from "zod";

import { defineComponent, id, text } from "../define";

export default defineComponent({
  name: "Code",
  family: "poncho",
  summary: "A code listing with its file name and language, and highlighted lines.",
  props: z.strictObject({
    code: z.string(),
    lang: text.optional(),
    file: text.optional(),
    highlight: z.array(z.number().int().positive()).optional(),
    id,
  }),
  children: "none",
  block: true,
});
