import { z } from "zod";

import { PipeError, type PipeCell, type PipeRow } from "./define";
import { requireText } from "./pipe";

export const reviewId = z.string().regex(/^[A-Za-z][A-Za-z0-9_-]*$/, "must start with a letter and use only letters, numbers, - or _");

export function uniqueIds(items: { id: string }[]): boolean {
  return new Set(items.map((item) => item.id)).size === items.length;
}

function plain(cell: PipeCell): PipeCell {
  if (cell.chip) throw new PipeError("this part has no [tone] status cells", cell.line, cell.column);
  return cell;
}

/** Reads `id | text | required or advisory | extra`. */
export function reviewRow(row: PipeRow, usage: string, maxCells: number): { id: string; text: string; required: boolean; extra?: PipeCell } {
  const [id, text, policy, extra] = row.cells.map(plain);
  if (!text) throw new PipeError(`row needs at least ${usage.split(" | ").slice(0, 2).join(" | ")}`, row.line, row.column);
  if (row.cells.length > maxCells) throw new PipeError(`row has ${row.cells.length} cells; use ${usage}`, row.cells[maxCells].line, row.cells[maxCells].column);
  if (policy && !["", "required", "advisory"].includes(policy.text)) {
    throw new PipeError(`"${policy.text}" is not a policy; use required or advisory`, policy.line, policy.column);
  }
  return { id: requireText(id, "id"), text: requireText(text, "text"), required: policy?.text === "required", extra };
}
