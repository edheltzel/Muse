import { randomUUID } from "node:crypto";
import { lstat, mkdir, realpath, rename, rm, writeFile } from "node:fs/promises";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

import type { PlanParseError } from "./mdx-loader";
import { escapeHtml } from "./shared";

function renderParseErrorPage(error: PlanParseError): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'" />
<title>Plan could not be parsed</title>
<style>
:root { color-scheme: light dark; --page: #f3f1ea; --ink: #1d1c19; --muted: #5d5a52; --line: #d9d5c9; }
@media (prefers-color-scheme: dark) { :root { --page: #161512; --ink: #ecebe6; --muted: #a8a59b; --line: #3a3832; } }
body { margin: 0; background: var(--page); color: var(--ink); font: 16px/1.5 "Inter Tight", "Helvetica Neue", Arial, system-ui, sans-serif; }
main { max-width: 44rem; margin: 0 auto; padding: 3rem 1.25rem; }
h1 { font-size: 1.6rem; line-height: 1.2; margin: 0 0 1rem; }
p { color: var(--muted); }
pre { white-space: pre-wrap; overflow-wrap: anywhere; border: 1px solid var(--line); border-radius: 6px; padding: 1rem; font: 14px/1.45 "JetBrains Mono", ui-monospace, monospace; color: var(--ink); }
</style>
</head>
<body>
<main data-plan-parse-error>
<h1>This plan could not be parsed</h1>
<p>${escapeHtml(error.file)}, line ${error.line}, column ${error.column}</p>
<pre>${escapeHtml(error.reason)}</pre>
<p>Fix the MDX at that line, then render again. No review controls are shown until the plan parses.</p>
<ul>
<li>JSON or code in prose: put it in a fenced code block (three backticks and a language such as <code>json</code>), or escape each brace as <code>\\{</code>.</li>
<li>A bare <code>&lt;</code> such as <code>Latency &lt;100ms</code>: write <code>\\&lt;</code> or <code>&amp;lt;</code>.</li>
<li>An HTML comment: use an MDX comment, <code>{/* note */}</code>.</li>
<li>A component shown as an example: put it in a fenced code block, never in a <code>&lt;div&gt;</code>, <code>&lt;pre&gt;</code> or an indented line.</li>
</ul>
</main>
</body>
</html>
`;
}

/** Replaces both exports, so an earlier page never stays next to a broken source. */
export async function writeParseErrorPage(distDir: string, error: PlanParseError) {
  const page = renderParseErrorPage(error);
  const outputs = { indexPath: join(distDir, "index.html"), staticExportPath: join(distDir, "static-export.html") };
  await assertNoSymlinkOutputs(dirname(resolve(distDir)), Object.values(outputs));
  await mkdir(distDir, { recursive: true });
  await Promise.all(Object.values(outputs).map((path) => writeAtomically(path, page)));
  return { ...outputs, parseError: error };
}

async function assertNoSymlinkPath(rootDir: string, targetPath: string): Promise<void> {
  const rootPath = resolve(rootDir);
  const relativePath = relative(rootPath, resolve(targetPath));
  if (!relativePath || relativePath === ".." || relativePath.startsWith(`..${sep}`) || isAbsolute(relativePath)) {
    throw new Error(`Render output path is outside the output root: ${targetPath}`);
  }

  let current = await realpath(rootDir);
  for (const segment of relativePath.split(sep).filter(Boolean)) {
    current = join(current, segment);
    try {
      if ((await lstat(current)).isSymbolicLink()) {
        throw new Error(`Refusing to write render output through a symbolic link: ${targetPath}`);
      }
    } catch (error) {
      if (typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT") break;
      throw error;
    }
  }
}

export async function assertNoSymlinkOutputs(rootDir: string, targetPaths: readonly string[]): Promise<void> {
  await Promise.all(targetPaths.map((path) => assertNoSymlinkPath(rootDir, path)));
}

async function writeAtomically(path: string, contents: string): Promise<void> {
  const temporary = join(dirname(path), `.${basename(path)}.${randomUUID()}.tmp`);
  try {
    await writeFile(temporary, contents, { flag: "wx" });
    await rename(temporary, path);
  } catch (error) {
    await rm(temporary, { force: true });
    throw error;
  }
}
