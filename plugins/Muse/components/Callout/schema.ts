import { z } from "zod";

import { defineComponent, id, text } from "../define";

export default defineComponent({
  name: "Callout",
  family: "poncho",
  summary: "A note set apart from the text, with its tone word printed.",
  props: z.strictObject({
    tone: z.enum(["note", "tip", "warn", "stop"]).optional(),
    title: text.optional(),
    id,
  }),
  children: "markdown",
  block: true,
});
