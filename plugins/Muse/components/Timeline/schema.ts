import { z } from "zod";

import { defineComponent, id, text } from "../define";

export default defineComponent({
  name: "Timeline",
  family: "poncho",
  summary: "A dated sequence of events with printed status labels.",
  props: z.strictObject({ label: text, id }),
  children: "only:Event",
  block: true,
});
