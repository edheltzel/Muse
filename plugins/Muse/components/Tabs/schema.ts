import { z } from "zod";

import { defineComponent, id, text } from "../define";

export default defineComponent({
  name: "Tabs",
  family: "poncho",
  summary: "Alternative views of one thing; every panel shows without JavaScript.",
  props: z.strictObject({ label: text, id }),
  children: "only:Tab",
  block: true,
});
