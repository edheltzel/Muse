import { z } from "zod";
import { defineComponent, id, text } from "../define";

export default defineComponent({
  name: "Mermaid",
  family: "muse",
  summary: "An offline diagram with source, zoom, pan and expand controls.",
  props: z.strictObject({ caption: text, source: text, id }),
  children: "none",
  block: true,
});
