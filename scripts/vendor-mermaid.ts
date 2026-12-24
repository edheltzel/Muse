import { createHash } from "node:crypto";
import { copyFile, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { MERMAID_SHA256, MERMAID_VERSION } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/assets";

const root = join(import.meta.dir, "..");
const dependency = join(root, "node_modules", "mermaid");
const assets = join(root, "plugins", "Muse", "skills", "do-muse", "tools", "interactive-plan", "assets");

const { version } = JSON.parse(await readFile(join(dependency, "package.json"), "utf8")) as { version: string };
if (version !== MERMAID_VERSION) {
  throw new Error(`node_modules/mermaid is ${version} but assets.ts pins ${MERMAID_VERSION}; run vp install`);
}

const runtime = await readFile(join(dependency, "dist", "mermaid.min.js"));
const digest = createHash("sha256").update(runtime).digest("hex");
const check = process.argv.includes("--check");

if (check) {
  const vendored = createHash("sha256").update(await readFile(join(assets, "mermaid.min.js"))).digest("hex");
  if (vendored !== digest || digest !== MERMAID_SHA256) {
    throw new Error(`vendored Mermaid ${vendored} does not match dependency ${digest} and pin ${MERMAID_SHA256}`);
  }
  console.log(`mermaid ${version} vendored runtime matches the dependency (${digest})`);
} else {
  await writeFile(join(assets, "mermaid.min.js"), runtime);
  await copyFile(join(dependency, "LICENSE"), join(assets, "notices", `mermaid-${version}-LICENSE.txt`));
  console.log(`mermaid ${version} sha256 ${digest}`);
  console.log(`set MERMAID_SHA256 in assets.ts to that value if it changed`);
}
