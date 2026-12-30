import { readFile, writeFile } from "node:fs/promises";

import { recordFeedback, runThreadCommand, runVersionCommand } from "./agent-commands";
import { checkFile } from "./check";
import { inlineDeck } from "./inline-assets";
import { diagnose } from "./doctor";
import { runMcp } from "./mcp";
import { openReview, reportDelivery, sayInChat, watchReview } from "./open-review";
import { renderPageFile } from "./render-page";
import { readGuide } from "./shipped";
import { showView } from "./show-view";
import { runServer, serverStatus, startServer, stopServer } from "./server-lifecycle";

const USAGE = `Usage:
  muse open <file or folder>            Open a document and wait for the review
  muse watch <file or folder>           Wait for the next feedback on an open document
  muse reply <file> <id> --message ...  Answer a comment
  muse resolve <file> <id>              Mark a comment as resolved
  muse record <file> --message ...      Save what the reviewer said outside the page
  muse say <file> --message ...         Write to the reviewer in the chat
  muse report <file> <number> <state>   Say that feedback is done, stopped or failed
  muse render <file or folder>          Write the page to dist/
  muse checkpoint <file> --summary ...  Save a version
  muse versions <file>                  List the saved versions
  muse restore <file> <version>         Put a version back; the current text is saved first
  muse check <file, folder or deck>     Report problems, and text that is cut off, covered or too faint
  muse show-view <file or folder>       Print a review card for Empryo's show tool
  muse inline <deck.html>               Put all assets of a slide deck into its file
  muse recipe [name]                    Print how to write a kind of page; without a name, list them
  muse part [Name]                      Print the props and an example of a part
  muse start | status | stop            The background server
  muse doctor                           Check that Muse can run
  muse mcp                              MCP server on standard input and output

Add --json for machine-readable output.`;

const [command, ...args] = process.argv.slice(2);
const json = args.includes("--json");
const say = (value: object, text: string) => console.log(json ? JSON.stringify(value) : text);
const only = (flags: string[]) => {
  if (args.some((arg) => !flags.includes(arg))) throw new Error(USAGE);
};

async function run(): Promise<void> {
  switch (command) {
    case "open": return openReview(args);
    case "watch": return watchReview(args);
    case "say": return sayInChat(args);
    case "report": return reportDelivery(args);
    case "record": return recordFeedback(args);
    case "show-view": {
      if (args.length !== 1) throw new Error(USAGE);
      return console.log(JSON.stringify(await showView(args[0]), null, 2));
    }
    case "reply":
    case "resolve": return runThreadCommand(command, args);
    case "checkpoint":
    case "versions":
    case "restore": return runVersionCommand(command, args);
    case "render": {
      if (args.length !== 1) throw new Error(USAGE);
      const { indexPath, staticExportPath, parseError } = await renderPageFile(args[0]);
      console.log(`Rendered ${indexPath}`);
      console.log(`Static ${staticExportPath}`);
      if (parseError) throw new Error(`Plan did not parse: ${parseError.message}`);
      return;
    }
    case "recipe":
    case "part":
      if (args.length > 1) throw new Error(USAGE);
      return console.log(readGuide(command, args[0]));
    case "inline": {
      const [path, ...rest] = args;
      if (!path?.endsWith(".html") || rest.length) throw new Error("Usage: muse inline <deck.html>");
      await writeFile(path, await inlineDeck(await readFile(path, "utf8")));
      return console.log(`Ready: ${path}`);
    }
    case "check": {
      const rest = args.filter((arg) => arg !== "--json");
      const at = rest.indexOf("--sheet");
      const [, sheet] = at < 0 ? [] : rest.splice(at, 2);
      if (rest.length !== 1 || (at >= 0 && !sheet?.endsWith(".png"))) throw new Error("Usage: muse check <file, folder or deck.html> [--sheet <file.png>] [--json]");
      const result = await checkFile(rest[0], sheet);
      if (result.problems.length) process.exitCode = 1;
      const lines = result.problems.map(({ at, message }) => `${at}: ${message}`);
      if (result.layout === "not checked") {
        process.exitCode = 2;
        lines.push(`The layout was not checked. ${result.reason}`);
      } else if (sheet) lines.push(`Sheet: ${sheet}`);
      return say(result, [...(result.problems.length || result.reason ? [] : ["No problems found"]), ...lines].join("\n"));
    }
    case "start": {
      only(["--json"]);
      const { record: _, ...server } = await startServer();
      return say(server, `${server.reused ? "Already running" : "Started"}: process ${server.pid}, port ${server.port}`);
    }
    case "status": {
      only(["--json"]);
      const status = await serverStatus();
      return say(status, "pid" in status ? `${status.running ? "Running" : "Not answering"}: process ${status.pid}, port ${status.port}` : "Not running");
    }
    case "stop": {
      only(["--json"]);
      const { stopped, ...rest } = await stopServer();
      return say({ stopped, ...rest }, stopped ? "Stopped" : "Not running");
    }
    case "doctor": {
      only(["--json"]);
      const checks = await diagnose();
      const ok = checks.every((check) => check.ok);
      if (!ok) process.exitCode = 1;
      return say({ ok, checks }, checks.map((check) => `${check.ok ? "ok     " : "problem"}  ${check.name}: ${check.detail}`).join("\n"));
    }
    case "mcp": {
      only([]);
      return runMcp();
    }
    case "__serve": return runServer();
    case "help":
    case "--help":
    case "-h": return console.log(USAGE);
    default: throw new Error(USAGE);
  }
}

try {
  await run();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
