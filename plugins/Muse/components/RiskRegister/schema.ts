import { z } from "zod";

import { CHIP_TONES, defineComponent, id, PipeError, text } from "../define";
import { requireText } from "../pipe";

const chip = z.strictObject({ tone: z.enum(CHIP_TONES), label: text });

export default defineComponent({
  name: "RiskRegister",
  family: "recipe",
  summary: "Risks with likelihood, impact and mitigation.",
  props: z.strictObject({
    caption: text,
    id,
    risks: z.array(z.strictObject({ name: text, likelihood: chip, impact: chip, mitigation: text })).min(1),
  }),
  children: "pipe",
  block: true,
  fromPipe: (rows) => ({
    risks: rows.map(({ cells, line, column }) => {
      if (cells.length !== 4) throw new PipeError("use Risk | [tone] Likelihood | [tone] Impact | Mitigation", line, column);
      const [name, likelihood, impact, mitigation] = cells;
      if (name.chip || mitigation.chip) throw new PipeError("only likelihood and impact take chips", line, column);
      if (!likelihood.chip) throw new PipeError("expected a [tone] likelihood", line, likelihood.column);
      if (!impact.chip) throw new PipeError("expected a [tone] impact", line, impact.column);
      return { name: requireText(name, "risk"), likelihood: likelihood.chip, impact: impact.chip, mitigation: requireText(mitigation, "mitigation") };
    }),
  }),
});
