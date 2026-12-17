import { z } from "zod";

import { defineComponent, id, text } from "../define";

export default defineComponent({
  name: "Steps",
  family: "poncho",
  summary: "An ordered list of work with each step's status printed.",
  props: z.strictObject({ label: text, id }),
  children: "only:Step",
  block: true,
});
