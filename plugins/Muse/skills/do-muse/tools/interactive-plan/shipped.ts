import { readShippedFiles } from "./shipped-files" with { type: "macro" };

const files = readShippedFiles();

/** A file of the plugin that lives outside the skill folder, by its path in the plugin. */
export function shipped(path: string): string {
  if (!Object.hasOwn(files, path)) throw new Error(`${path} is not part of Muse.`);
  return files[path];
}

export const VERSION = String((JSON.parse(shipped("plugin.json")) as { version: string }).version);

/** `muse recipe` and `muse part`: the guides an installed skill cannot open as files. */
export function readGuide(kind: "recipe" | "part", name?: string): string {
  const [before, after] = kind === "recipe" ? ["commands/", ".md"] : ["components/", "/README.md"];
  const names = Object.keys(files).filter((path) => path.startsWith(before)).map((path) => path.slice(before.length, -after.length));
  if (name === undefined) return names.join("\n");
  if (!names.includes(name)) throw new Error(`There is no ${kind} ${name}. There is: ${names.join(", ")}.`);
  return shipped(before + name + after).trimEnd();
}
