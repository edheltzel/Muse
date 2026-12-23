import { CHIP_TONES, PipeError, type ChipTone, type PipeCell, type PipeRow } from "./define";

const SEPARATOR = /^:?-{3,}:?$/;
const TOKEN = /^\[([a-z]+)\](?:\s+(.*))?$/;

function splitCells(line: string): { raw: string; offset: number }[] {
  const cells: { raw: string; offset: number }[] = [];
  let start = 0;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === "\\") {
      i++;
      continue;
    }
    if (line[i] === "|") {
      cells.push({ raw: line.slice(start, i), offset: start });
      start = i + 1;
    }
  }
  cells.push({ raw: line.slice(start), offset: start });
  if (cells.length > 1 && cells[0].raw.trim() === "" && line.trimStart().startsWith("|")) cells.shift();
  if (cells.length > 1 && cells.at(-1)!.raw.trim() === "" && line.trimEnd().endsWith("|")) cells.pop();
  return cells;
}

function unescape(raw: string): string {
  return raw.replace(/\\([\\|[\]>])/g, "$1");
}

function readCell(raw: string, line: number, column: number): PipeCell {
  const lead = raw.length - raw.trimStart().length;
  const trimmed = raw.trim();
  const at = trimmed === "" ? column : column + lead;
  const token = TOKEN.exec(trimmed);
  if (!token) return { text: unescape(trimmed), line, column: at };
  const tone = token[1];
  if (!(CHIP_TONES as readonly string[]).includes(tone)) {
    throw new PipeError(`[${tone}] is not a status tone; use one of ${CHIP_TONES.join(", ")}, or write \\[${tone}] for literal text`, line, at);
  }
  const label = unescape(token[2]?.trim() ?? "");
  if (label === "") throw new PipeError(`[${tone}] needs a label after it, such as [${tone}] Done`, line, at);
  return { text: label, chip: { tone: tone as ChipTone, label }, line, column: at };
}

export function parsePipeRows(source: string, firstLine: number, firstColumn: number): PipeRow[] {
  const rows: PipeRow[] = [];
  source.split(/\r\n?|\n/).forEach((text, index) => {
    const line = firstLine + index;
    const base = index === 0 ? firstColumn : 1;
    if (text.trim() === "") return;
    const cells = splitCells(text);
    if (cells.every((cell) => SEPARATOR.test(cell.raw.trim()))) return;
    const lead = text.length - text.trimStart().length;
    rows.push({ line, column: base + lead, cells: cells.map((cell) => readCell(cell.raw, line, base + cell.offset)) });
  });
  return rows;
}

export function requireText(cell: PipeCell, what: string): string {
  if (cell.text.trim() === "") throw new PipeError(`${what} is blank`, cell.line, cell.column);
  return cell.text;
}

export function cellValue(cell: PipeCell): string | { chip: { tone: ChipTone; label: string } } {
  return cell.chip ? { chip: cell.chip } : cell.text;
}
