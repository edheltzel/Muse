import { openReview } from "./open-review";
import { renderPageFile } from "./render-page";

const [command, ...args] = process.argv.slice(2);

if (command === "open") {
  await openReview(args);
} else if (command === "render" && args.length === 1) {
  const { indexPath, staticExportPath, parseError } = await renderPageFile(args[0]);
  console.log(`Rendered ${indexPath}`);
  console.log(`Static ${staticExportPath}`);
  if (parseError) {
    console.error(`Plan did not parse: ${parseError.message}`);
    process.exitCode = 1;
  }
} else {
  throw new Error("Usage: muse open <file.md|file.mdx|folder> [--json] | muse render <file.md|file.mdx|folder>");
}
