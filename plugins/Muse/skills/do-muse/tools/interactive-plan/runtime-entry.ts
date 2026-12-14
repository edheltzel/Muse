import { renderPlanFolder } from "./render";
import { reviewUrl, servePlanPreferringPort } from "./server";

function usage(): never {
  throw new Error("Usage: bun runtime.mjs <render|serve> <plan-dir> [port]");
}

const [command, planDir, portArg] = process.argv.slice(2);
if (!command || !planDir) usage();

if (command === "render") {
  const outputs = await renderPlanFolder(planDir);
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
