import { z } from "zod";

import { CHIP_TONES, defineComponent, id, PipeError, text } from "../define";
import { requireText } from "../pipe";

const item = z.strictObject({
  label: text,
  value: text,
  tone: z.enum(CHIP_TONES).optional(),
  status: text.optional(),
  delta: text.optional(),
});

export default defineComponent({
  name: "StatusBoard",
  family: "recipe",
  summary: "A row of headline numbers, each with an optional status chip and note.",
  props: z.strictObject({ label: text, items: z.array(item).min(1), id }),
  children: "pipe",
  block: true,
  fromPipe: (rows) => ({
    items: rows.map((row) => {
      const [label, value, status, note, extra] = row.cells;
      if (!value) throw new PipeError("row needs at least Label | Value", row.line, row.column);
      if (extra) throw new PipeError(`row has ${row.cells.length} cells; use Label | Value | [tone] Status | Note`, extra.line, extra.column);
      const chip = [label, value, note].find((cell) => cell?.chip);
      if (chip) throw new PipeError("only the third cell can hold a [tone] status", chip.line, chip.column);
      if (status && !status.chip && status.text !== "") throw new PipeError("the status cell needs a [tone] label, such as [ok] On track", status.line, status.column);
      return {
        label: requireText(label, "label"),
        value: requireText(value, "value"),
        ...(status?.chip ? { tone: status.chip.tone, status: status.chip.label } : {}),
        ...(note?.text ? { delta: note.text } : {}),
      };
    }),
  }),
});
