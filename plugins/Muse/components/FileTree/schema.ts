import { z } from "zod";

import { defineComponent, id, text } from "../define";

interface Entry {
  name: string;
  note?: string;
  children?: Entry[];
}

const entry: z.ZodType<Entry> = z.lazy(() =>
  z.strictObject({
    name: text,
    note: text.optional(),
    children: z.array(entry).optional(),
  }),
);

export default defineComponent({
  name: "FileTree",
  family: "poncho",
  summary: "A folder tree with notes; folders are marked in text by a trailing slash.",
  props: z.strictObject({ entries: z.array(entry).min(1), label: text, id }),
  children: "none",
  block: true,
});
