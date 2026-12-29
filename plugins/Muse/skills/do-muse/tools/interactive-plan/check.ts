import { readFile, realpath } from "node:fs/promises";

import { parseFrontmatter } from "./mdx-loader";
import { pageFormat, renderPages, resolveSource } from "./render-page";
import { checkWalkthrough } from "./walkthrough";

/** `muse check`: problems that a page would show without complaint. */
export async function checkFile(path: string) {
  const file = await realpath(await resolveSource(path));
  const source = await readFile(file, "utf8");
  await renderPages({ source, format: pageFormat(file), path: file });
  const { frontmatter } = parseFrontmatter(source);
  return { path: file, problems: frontmatter.kind === "walkthrough" ? await checkWalkthrough(source, file) : [] };
}
