import { z } from "zod";

import { CHIP_TONES, defineComponent, text } from "../define";

export default defineComponent({
  name: "StatusChip",
  family: "poncho",
  summary: "A status word with its own glyph and tone; colour is never the only signal.",
  props: z.strictObject({
    tone: z.enum(CHIP_TONES),
    label: text,
  }),
  children: "none",
  block: false,
});
