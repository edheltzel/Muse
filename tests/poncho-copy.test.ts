import { describe, expect, test } from "bun:test";
import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";

const designDir = join(import.meta.dir, "../plugins/Muse/design");
const patternsDir = join(designDir, "patterns");

async function listFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true, recursive: true });
  return entries.filter((e) => e.isFile()).map((e) => relative(patternsDir, join(e.parentPath, e.name))).sort();
}

describe("Poncho patterns copy", () => {
  test("matches the recorded Poncho commit file for file", async () => {
    const source = JSON.parse(await readFile(join(designDir, "poncho-source.json"), "utf8")) as { version: string; files: Record<string, string> };
    expect(await listFiles(patternsDir)).toEqual(Object.keys(source.files).sort());
    for (const [file, sha] of Object.entries(source.files)) {
      const actual = new Bun.CryptoHasher("sha256").update(await readFile(join(patternsDir, file))).digest("hex");
      expect(`${file} ${actual}`).toBe(`${file} ${sha}`);
    }
    expect((await readFile(join(patternsDir, "VERSION"), "utf8")).trim()).toBe(source.version);
  });
});
