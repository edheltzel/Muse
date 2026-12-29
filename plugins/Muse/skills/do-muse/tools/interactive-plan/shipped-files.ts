import { readFileSync } from "node:fs";
import { join } from "node:path";

/**
 * A macro: it runs while the bundle is built and leaves its result in the code.
 * An installed skill is one folder, so nothing at run time may read a file outside it.
 */
export function readShippedFiles(): Record<string, string> {
  const plugin = join(import.meta.dir, "../../../..");
  const paths = ["DESIGN.md", "plugin.json", "design/*.css", "design/patterns/{tokens,patterns,document}.css", "design/patterns/tabs.js", "commands/*.md", "components/*/README.md"]
    .flatMap((pattern) => [...new Bun.Glob(pattern).scanSync(plugin)]).sort();
  return Object.fromEntries(paths.map((path) => [path.replaceAll("\\", "/"), readFileSync(join(plugin, path), "utf8").replace(/\r\n?/g, "\n")]));
}
