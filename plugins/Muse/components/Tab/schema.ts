import { z } from "zod";

import { defineComponent, id, text } from "../define";

export default defineComponent({
  name: "Tab",
  family: "poncho",
  summary: "One labelled panel inside Tabs.",
  props: z.strictObject({ label: text, id }),
  children: "markdown",
  block: true,
});
