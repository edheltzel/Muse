# Interactive plans and recaps

A plan or recap is one MDX file that a person reviews in the browser.

## Files

`.agents/visual-plans/<slug>/` or `.agents/visual-recaps/<slug>/`:

- `plan.mdx`: the document and the record of its review. Comments, answers and ticks are saved in it.
- `agent-handoff.json` and `agent-handoff.md`: written only by Approve.
- `dist/index.html` and `dist/static-export.html`: written by `render`. The static export works offline and has no live controls.

Put `title`, `slug` and `kind` (`plan` or `recap`) in the frontmatter. `canvas.mdx` and `visual-explainer.json` are no longer read: the renderer stops and says where their content goes.

## Review

`muse open <file or folder> --json` opens the page and waits. When the reviewer finishes it prints `{ "events": [event], "timedOut": false, "nextSequence": 2 }`. The event has:

- `outcome`: `approved`, `approved_with_notes` or `changes_requested`. It is absent when the reviewer finished without approving and nothing blocks. That is not approval.
- `warning`: something beside the review went wrong, such as a version that could not be saved. The review itself is in the file.
- `items`: every comment. `requiredAction` says what it asks for. `answer_without_editing` means a question: reply, and do not change the document for it. Each has `id`, `anchor`, `intent`, `blocks`, `requiredAction`, `status`, `owner`, `text` and `replies`.
- `handoff`: the two file paths, after approval.

If your shell limits how long a command may run, add `--timeout <seconds>`. A wait that ends without feedback prints `"timedOut": true` and exits with 1. The page stays open, so continue with `muse watch <file> --json --timeout <seconds>`, which also returns feedback sent in between.

The page stays open after the reviewer sends feedback, and shows what you do with it. When you finish a round, say so: `muse report <file> <sequence> done`. Use `stopped` when you did not finish, or `failed` when you could not, with `--note "<one sentence>"`. Then wait again with `muse watch`. Only approval ends the review.

The page has a chat. When the reader writes there, the wait returns an event with `"type": "chat.message"` and `text`. Answer with `muse say <file> --message "<text>"` and wait again. Chat is not saved in the document, so put anything that must last into a reply.

After you act on a comment, answer it: `muse reply <file> <id> --message "<what you did>" --author "<your name>"`. Use `muse resolve <file> <id> --note "<what was done>"` when it is fully done. Both update the open page.

If the `muse_` MCP tools are available, use them instead of these commands: `muse_open_document`, then `muse_watch_review_events` until it returns events.

An answer or a tick counts only for the words it was given to. If you change the words or options of a question or a checklist item, the reviewer has to answer it again.

Pages are served by a background server that `open` starts and that ends after 30 unused minutes. `muse status`, `muse stop` and `muse doctor` show, end and check it. MDX files that import local modules keep the loaded version until `muse stop`.

Muse saves a version each time the reviewer sends or approves. Before a large rewrite, save one yourself: `muse checkpoint <file> --summary "<what this is>"`. `muse versions <file>` lists them and `muse restore <file> <number>` puts one back; the current text is saved first, so nothing is lost. They are in `.muse-review/`, which git ignores.

Muse checks for changes right before it writes, and waits for other Muse commands. An editor that writes in that same instant can still be overwritten, so do not save the file while the reviewer is sending.

Comments block approval unless the reviewer marks them "Doesn't block". Required questions and checklist items block until done.

The handoff's `approvalDigest` is the SHA-256 of the approved file. If `shasum -a 256 plan.mdx` gives another value, the file changed after approval, so ask again. The digest decides, not the word `approved` in the frontmatter: editing the file yourself does not change that word.

After an approval, leave the file as it is and build from it. A reply or a resolved comment changes the file too and ends the approval. Read the open notes in the handoff's `notes`, and report on them in the chat.

Muse needs Bun. Pages carry no framework and no remote code. Do not add Agent Native packages or a hosted plan service.
