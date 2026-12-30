export function parseFrontmatter(source: string): { frontmatter: Record<string, string>; body: string } {
  if (!source.startsWith("---\n")) return { frontmatter: {}, body: source };
  const end = source.indexOf("\n---", 4);
  if (end === -1) return { frontmatter: {}, body: source };
  const raw = source.slice(4, end).trim();
  const frontmatter: Record<string, string> = {};
  for (const line of raw.split(/\r?\n/)) {
    const match = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (match) frontmatter[match[1]] = match[2].replace(/^["']|["']$/g, "");
  }
  return { frontmatter, body: source.slice(end + 5).replace(/^\n/, "") };
}

export class PlanParseError extends Error {
  constructor(
    readonly file: string,
    readonly line: number,
    readonly column: number,
    readonly reason: string,
  ) {
    super(`${file} line ${line}, column ${column}: ${reason}`);
    this.name = "PlanParseError";
  }
}

export function frontmatterLineCount(source: string, body: string): number {
  return source.endsWith(body) ? (source.slice(0, source.length - body.length).match(/\n/g)?.length ?? 0) : 0;
}

export function planParseError(error: unknown, file: string, lineOffset: number): PlanParseError {
  if (error instanceof PlanParseError) return error;
  if (error instanceof Error && error.name === "ComponentError") {
    const at = /:(\d+):(\d+) /.exec(error.message);
    return new PlanParseError(file, Number(at?.[1] ?? 1), Number(at?.[2] ?? 1), error.message);
  }
  const place = error as { line?: number; column?: number; reason?: string; message?: string };
  return new PlanParseError(
    file,
    (place.line ?? 1) + lineOffset,
    place.column ?? 1,
    place.reason ?? place.message ?? String(error),
  );
}
