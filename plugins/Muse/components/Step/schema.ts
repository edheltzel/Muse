import { z } from "zod";

import { defineComponent, id, text } from "../define";

export default defineComponent({
  name: "Step",
  family: "poncho",
  summary: "One step inside Steps: done, current or todo.",
  props: z.strictObject({
    title: text,
    status: z.enum(["done", "current", "todo"]).optional(),
    id,
  }),
  children: "markdown",
  block: true,
});
