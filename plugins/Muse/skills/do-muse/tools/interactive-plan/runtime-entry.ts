import { renderPlanFolder } from "./render";
import { reviewUrl, servePlanPreferringPort } from "./server";

function usage(): never {
  throw new Error("Usage: bun runtime.mjs open <file.md|file.mdx> [--json] | bun runtime.mjs render <plan-dir> [--renderer=poncho] | bun runtime.mjs serve <plan-dir> [port]");
}

const args = process.argv.slice(2);
const renderer = args.find((arg) => arg.startsWith("--renderer="))?.slice("--renderer=".length) ?? "auto";
if (renderer !== "auto" && renderer !== "poncho") usage();
const [command, planDir, portArg] = args.filter((arg) => !arg.startsWith("--renderer="));
if (!command || !planDir) usage();
if (command === "serve" && renderer === "poncho") {
  throw new Error("--renderer=poncho is render only for now; serve selects the renderer automatically");
}

if (command === "open") {
  await (await import("./open-review")).openReview(args.slice(1));
} else if (command === "render") {
  const outputs = renderer === "poncho" ? await (await import("./render-page")).renderPageFile(planDir) : await renderPlanFolder(planDir);
  console.log(`Rendered ${outputs.indexPath}`);
  console.log(`Static ${outputs.staticExportPath}`);
  const parseError = "parseError" in outputs ? (outputs.parseError as Error | undefined) : undefined;
  if (parseError) {
    console.error(`Plan did not parse: ${parseError.message}`);
    process.exitCode = 1;
  }
} else if (command === "serve") {
  const port = portArg === undefined ? undefined : Number(portArg);
  if (port !== undefined && (!Number.isInteger(port) || port < 0 || port > 65_535)) usage();
  const server = await servePlanPreferringPort(planDir, port);
  console.log(`Muse plan review: ${reviewUrl(server)}`);
} else {
  usage();
}
