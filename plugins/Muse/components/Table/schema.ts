import { z } from "zod";

import { CHIP_TONES, defineComponent, id, PipeError, text } from "../define";
import { cellValue, requireText } from "../pipe";

const chip = z.strictObject({
  chip: z.strictObject({ tone: z.enum(CHIP_TONES), label: text }),
});
const cell = z.union([z.string(), z.number(), chip]);

export default defineComponent({
  name: "Table",
  family: "poncho",
  summary: "A captioned data table; write it as pipe rows or as columns and rows props.",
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
  children: "pipe",
  block: true,
  fromPipe: ([header, ...rows]) => {
    const chip = header.cells.find((cell) => cell.chip);
    if (chip) throw new PipeError("the first row is the header and cannot hold a status chip", chip.line, chip.column);
    if (rows.length === 0) throw new PipeError("needs at least one row after the header row", header.line, header.column);
    for (const row of rows) {
      if (row.cells.length !== header.cells.length) {
        throw new PipeError(`row has ${row.cells.length} ${row.cells.length === 1 ? "cell" : "cells"}; the header has ${header.cells.length} columns`, row.line, row.column);
      }
    }
    return { columns: header.cells.map((cell, index) => requireText(cell, `header cell ${index + 1}`)), rows: rows.map((row) => row.cells.map(cellValue)) };
  },
});
