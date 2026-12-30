import { mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { auditLayout, NoChromeError } from "./layout-audit";
import { parseFrontmatter } from "./mdx-loader";
import { pageFormat, renderPages, resolveSource } from "./render-page";
import { checkWalkthrough } from "./walkthrough";

export interface CheckProblem {
  /** What to open or edit: `page.mdx:12` or a link to the slide. */
  at: string;
  message: string;
}

const KINDS = { clipped: "clipped text", "off-screen": "text outside the page", overlap: "overlapping text", covered: "covered text", contrast: "weak contrast" };

/** `muse check`: problems that a page or deck would show without complaint. */
export async function checkFile(path: string, sheet?: string): Promise<{ path: string; problems: CheckProblem[]; layout: "checked" | "not checked"; reason?: string }> {
  const deck = path.endsWith(".html");
  const file = await realpath(deck ? path : await resolveSource(path));
  const problems: CheckProblem[] = [];
  let folder: string | undefined;
  try {
    let page = file;
    if (!deck) {
      const source = await readFile(file, "utf8");
      const { staticExport } = await renderPages({ source, format: pageFormat(file), path: file });
      if (parseFrontmatter(source).frontmatter.kind === "walkthrough") {
        for (const { line, message } of await checkWalkthrough(source, file)) problems.push({ at: `${file}:${line}`, message });
      }
      folder = await mkdtemp(join(tmpdir(), "muse-check-"));
      page = join(folder, "page.html");
      await writeFile(page, staticExport);
    }
    for (const { kind, anchor, text, detail, views } of await auditLayout(page, sheet)) {
      problems.push({ at: deck ? pathToFileURL(file).href + anchor : file + anchor, message: `${KINDS[kind]} "${text}": ${detail} (${views.join(", ")})` });
    }
    return { path: file, problems, layout: "checked" };
  } catch (error) {
    if (!(error instanceof NoChromeError)) throw error;
    return { path: file, problems, layout: "not checked", reason: error.message };
  } finally {
    if (folder) await rm(folder, { recursive: true, force: true });
  }
}
