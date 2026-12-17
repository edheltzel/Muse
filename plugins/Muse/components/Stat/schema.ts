import { z } from "zod";

import { defineComponent, text } from "../define";

export default defineComponent({
  name: "Stat",
  family: "poncho",
  summary: "One number inside Stats, with an optional tone, status word and trend.",
  props: z.strictObject({
    label: text,
    value: z.union([text, z.number()]),
    delta: text.optional(),
    tone: z.enum(["ok", "warn", "info", "stop", "neutral"]).optional(),
    status: text.optional(),
    trend: z.enum(["up", "down", "flat"]).optional(),
  }),
  children: "none",
  block: false,
});
