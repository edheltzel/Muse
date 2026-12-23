import { z } from "zod";

import { findRawHtmlViolations } from "../../skills/do-muse/tools/interactive-plan/raw-html-policy";
import { defineComponent, id, text } from "../define";

export default defineComponent({
  name: "Wireframe",
  family: "muse",
  summary: "A non-interactive HTML mockup with a descriptive caption.",
  props: z.strictObject({
    id,
    caption: text,
    html: text.superRefine((source, ctx) => {
      for (const message of findRawHtmlViolations(source)) ctx.addIssue({ code: "custom", message });
    }),
  }),
  children: "none",
  block: true,
});
