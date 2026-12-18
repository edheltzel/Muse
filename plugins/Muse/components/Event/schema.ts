import { z } from "zod";

import { isIsoDate } from "../../design/patterns/document";
import { defineComponent, id, text } from "../define";

export default defineComponent({
  name: "Event",
  family: "poncho",
  summary: "One dated item inside Timeline: done, current or todo.",
  props: z.strictObject({
    date: text.refine((value) => isIsoDate(value) && !value.startsWith("0000"), "expected a valid YYYY-MM or YYYY-MM-DD date"),
    title: text,
    status: z.enum(["done", "current", "todo"]).optional(),
    id,
  }),
  children: "markdown",
  block: true,
});
