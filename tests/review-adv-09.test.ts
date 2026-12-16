import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

describe("ADV-09 plugin folder is self-contained", () => {
  const dir = "plugins/Muse/skills/do-muse/tools/interactive-plan";
  const root = resolve("plugins/Muse");
  test("RFM source, licence and notice live under plugins/Muse", () => {
    for (const file of ["src/index.ts", "LICENSE", "NOTICE.md"]) {
      expect(existsSync(join(root, "vendor/rfm", file))).toBe(true);
    }
  });
  test("the packed file list carries the RFM source, licence and notice", async () => {
    const packed = Bun.spawnSync(["bun", "pm", "pack", "--dry-run"], {
      stdout: "pipe",
      stderr: "pipe",
    });
    const listing = packed.stdout.toString() + packed.stderr.toString();
    for (const file of ["vendor/rfm/src/index.ts", "vendor/rfm/LICENSE", "vendor/rfm/NOTICE.md"]) {
      expect(listing).toContain("plugins/Muse/" + file);
    }
  });
  test("review modules import nothing outside plugins/Muse", () => {
    for (const file of ["review-layer.ts", "review-write.ts"]) {
      const source = readFileSync(join(dir, file), "utf8");
      for (const match of source.matchAll(/from "(\.[^"]+)"/g)) {
        const target = resolve(dir, match[1] as string);
        expect(relative(root, target).startsWith("..")).toBe(false);
      }
    }
    expect(dirname(root)).toBeTruthy();
  });
});
