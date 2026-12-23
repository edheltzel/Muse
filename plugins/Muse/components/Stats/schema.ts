import { z } from "zod";

import { defineComponent, id, text } from "../define";

export default defineComponent({
  name: "Stats",
  family: "poncho",
  summary: "A row of headline numbers in ink-lined cells.",
  props: z.strictObject({ label: text, id }),
  children: "only:Stat",
  block: true,
});
