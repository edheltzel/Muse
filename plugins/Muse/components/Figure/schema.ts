import { z } from "zod";

import { defineComponent, id, text } from "../define";

export default defineComponent({
  name: "Figure",
  family: "poncho",
  summary: "A picture or diagram with a numbered caption below it.",
  props: z.strictObject({
    caption: text,
    number: z.number().int().positive().optional(),
    id,
  }),
  children: "markdown",
  block: true,
});
