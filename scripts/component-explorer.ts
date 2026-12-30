import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

import { openReview } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/open-review";
import { assertNoSymlinkOutputs } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/render";
import { renderPages } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/render-page";
import { DEFAULT_COMPONENTS_DIR } from "./gen-registry";

const showcase = join(DEFAULT_COMPONENTS_DIR, "showcase.generated.mdx");
const [command, ...args] = process.argv.slice(2);

if (command === "render") {
  const out = resolve(args[0] ?? join(import.meta.dir, "../dist"));
  const file = join(out, "component-explorer.html");
  await assertNoSymlinkOutputs(dirname(out), [file]);
  await mkdir(out, { recursive: true });
  await writeFile(file, (await renderPages({ source: await readFile(showcase, "utf8"), format: "mdx", path: showcase })).staticExport);
  console.log(`Rendered ${file}`);
} else if (command === "serve") {
  // `muse open` writes review data into the file it opens, so it gets a copy.
  const [port = "7375", folder] = args;
  const dir = folder ?? (await mkdtemp(join(tmpdir(), "muse-explorer-")));
  const clean = () => (folder ? Promise.resolve() : rm(dir, { recursive: true, force: true }));
  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.once(signal, () => void clean().finally(() => process.exit(0)));
  }
  try {
    const file = join(dir, "components.mdx");
    // An unwritten section would block approval, which this copy is for trying out.
    const text = (await readFile(showcase, "utf8")).replace(/^<Pending .*\/>$/m, "Left out here, because it would block approval.");
    await writeFile(file, text, { flag: "wx" });
    await openReview([file, "--no-open", "--print-url", "--json", "--port", port]);
  } finally {
    await clean();
  }
} else {
  throw new Error("Usage: component-explorer.ts render [folder] | serve [port] [folder]");
}
