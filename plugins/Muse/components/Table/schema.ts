import { z } from "zod";

import { defineComponent, id, text } from "../define";

const chip = z.strictObject({
  chip: z.strictObject({ tone: z.enum(["ok", "warn", "info", "stop", "neutral"]), label: text }),
});
const cell = z.union([z.string(), z.number(), chip]);

export default defineComponent({
  name: "Table",
  family: "poncho",
  summary: "A captioned data table that scrolls sideways inside its own region.",
  props: z
    .strictObject({
      columns: z.array(text).min(1),
      rows: z.array(z.array(cell)),
      caption: text,
      rowHeaders: z.boolean().optional(),
      align: z.array(z.enum(["left", "center", "right"])).optional(),
      id,
    })
    .superRefine((props, ctx) => {
      props.rows.forEach((row, index) => {
        if (row.length !== props.columns.length) {
          ctx.addIssue({ code: "custom", path: ["rows", index], message: `has ${row.length} ${row.length === 1 ? "cell" : "cells"}; the table has ${props.columns.length} columns` });
        }
      });
      if (props.align && props.align.length !== props.columns.length) {
        ctx.addIssue({ code: "custom", path: ["align"], message: `has ${props.align.length} entries; the table has ${props.columns.length} columns` });
      }
    }),
  children: "none",
  block: true,
});
