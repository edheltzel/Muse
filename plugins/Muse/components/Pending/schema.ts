import { z } from "zod";

import { defineComponent, id, text } from "../define";

export default defineComponent({
  name: "Pending",
  family: "muse",
  summary: "Holds the place of a section that is not written yet, and blocks approval.",
  props: z.strictObject({ title: text, id }),
  children: "none",
  block: true,
});
