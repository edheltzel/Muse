import { z } from "zod";

import { defineComponent, id, text } from "../define";

export default defineComponent({
  name: "Approve",
  family: "muse",
  summary: "States what approval of the document means.",
  props: z.strictObject({ label: text, id }),
  children: "markdown",
  block: true,
});
