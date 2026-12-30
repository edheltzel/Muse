import { openReview } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/open-review";

const [path, port = "0"] = process.argv.slice(2);
if (!path) throw new Error("Usage: vp run visual-plan:serve <file or folder> [port]");
await openReview([path, "--no-open", "--print-url", "--port", port]);
