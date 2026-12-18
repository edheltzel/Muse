import { z } from "zod";

import { defineComponent, id, PipeError, text } from "../define";
import { requireText } from "../pipe";

export default defineComponent({
  name: "DecisionMatrix",
  family: "recipe",
  summary: "A weighted comparison with an explicit choice.",
  props: z.strictObject({
    caption: text,
    id,
    criteria: z.array(z.strictObject({ label: text, weight: z.number().int().min(1).max(100) })).min(1),
    chosen: text.optional(),
    options: z.array(z.strictObject({ name: text, scores: z.array(z.number().min(0).max(5)) })).min(1),
  }).superRefine(({ criteria, chosen, options }, ctx) => {
    if (new Set(criteria.map(c => c.label)).size !== criteria.length) ctx.addIssue({ code: "custom", path: ["criteria"], message: "criterion labels must be unique" });
    const names = new Set(options.map(o => o.name));
    if (names.size !== options.length) ctx.addIssue({ code: "custom", path: ["options"], message: "option names must be unique" });
    if (chosen && !names.has(chosen)) ctx.addIssue({ code: "custom", path: ["chosen"], message: "must name an option" });
    options.forEach(({ scores }, i) => {
      if (scores.length !== criteria.length) ctx.addIssue({ code: "custom", path: ["options", i, "scores"], message: "supply one score per criterion" });
    });
  }),
  children: "pipe",
  block: true,
  fromPipe: (rows) => ({
    options: rows.map(({ cells: [option, ...scores] }) => {
      if (option.chip) throw new PipeError("expected an option name", option.line, option.column);
      return {
        name: requireText(option, "option"),
        scores: scores.map(cell => {
          if (cell.chip || !/^\d+(?:\.\d+)?$/.test(cell.text) || Number(cell.text) > 5) throw new PipeError("expected a score from 0 to 5", cell.line, cell.column);
          return Number(cell.text);
        }),
      };
    }),
  }),
});
