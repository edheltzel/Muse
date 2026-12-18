import { z } from "zod";

import { hasVisibleText } from "../../design/patterns/document";
import { defineComponent, id, text } from "../define";

const visible = text.refine(hasVisibleText, "must contain visible text");

export default defineComponent({
  name: "Chart",
  family: "poncho",
  summary: "A bar or line chart with an accessible description and a data table.",
  props: z.strictObject({
    kind: z.enum(["bar", "line"]),
    title: visible,
    summary: visible,
    x: text,
    xLabel: visible.optional(),
    series: z.array(z.strictObject({ key: text, label: visible })).min(1).max(4),
    data: z.array(z.record(z.string(), z.union([z.string(), z.number()]))).min(1),
    prefix: z.string().optional(),
    suffix: z.string().optional(),
    decimals: z.number().int().min(0).max(20).optional(),
    id,
  }).superRefine(({ series, data, x }, ctx) => {
    const keys = new Set([x]);
    for (const [index, { key }] of series.entries()) {
      if (keys.has(key)) ctx.addIssue({ code: "custom", path: ["series", index, "key"], message: "must differ from x and other series keys" });
      keys.add(key);
    }
    for (const [index, row] of data.entries()) {
      if (!Object.hasOwn(row, x) || !hasVisibleText(String(row[x]))) {
        ctx.addIssue({ code: "custom", path: ["data", index, x], message: "needs a category label" });
      }
      for (const { key } of series) {
        const value = row[key];
        if (typeof value !== "number" || (value !== 0 && (Math.abs(value) < 1e-15 || Math.abs(value) > 1e15))) {
          ctx.addIssue({ code: "custom", path: ["data", index, key], message: "expected zero or a number with magnitude between 1e-15 and 1e15" });
        }
      }
    }
  }),
  children: "none",
  block: true,
});
