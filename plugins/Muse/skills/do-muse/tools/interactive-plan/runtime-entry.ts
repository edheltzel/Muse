import { renderPlanFolder } from "./render";
import { renderPageFile } from "./render-page";
import { reviewUrl, servePlanPreferringPort } from "./server";

function usage(): never {
  throw new Error("Usage: bun runtime.mjs render <plan-dir> [--renderer=poncho] | bun runtime.mjs serve <plan-dir> [port]");
}

const args = process.argv.slice(2);
const renderer = args.find((arg) => arg.startsWith("--renderer="))?.slice("--renderer=".length) ?? "legacy";
if (renderer !== "legacy" && renderer !== "poncho") usage();
const [command, planDir, portArg] = args.filter((arg) => !arg.startsWith("--renderer="));
if (!command || !planDir) usage();
if (command === "serve" && renderer === "poncho") {
  throw new Error("--renderer=poncho is render only for now; serve uses the legacy renderer");
}

if (command === "render") {
  const outputs = renderer === "poncho" ? await renderPageFile(planDir) : await renderPlanFolder(planDir);
  console.log(`Rendered ${outputs.indexPath}`);
  console.log(`Static ${outputs.staticExportPath}`);
} else if (command === "serve") {
  const port = portArg === undefined ? undefined : Number(portArg);
  if (port !== undefined && (!Number.isInteger(port) || port < 0 || port > 65_535)) usage();
  const server = await servePlanPreferringPort(planDir, port);
  console.log(`Muse plan review: ${reviewUrl(server)}`);
} else {
  usage();
}
