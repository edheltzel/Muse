# Interactive plans and recaps

A plan or recap is one MDX file that a person reviews in the browser.

## Files

`.agents/visual-plans/<slug>/` or `.agents/visual-recaps/<slug>/`:

- `plan.mdx`: the document and the record of its review. Comments, answers and ticks are saved in it.
- `agent-handoff.json` and `agent-handoff.md`: written only by Approve.
- `dist/index.html` and `dist/static-export.html`: written by `render`. The static export works offline and has no live controls.

Put `title`, `slug` and `kind` (`plan` or `recap`) in the frontmatter. `canvas.mdx` and `visual-explainer.json` are no longer read: the renderer stops and says where their content goes.

## Review

`muse open <file or folder> --json` opens the page and waits. It prints one JSON event when the reviewer finishes:

- `outcome`: `approved`, `approved_with_notes` or `changes_requested`. It is absent when the reviewer finished without approving and nothing blocks. That is not approval.
- `items`: every comment with `id`, `anchor`, `intent`, `blocks`, `requiredAction`, `status`, `owner`, `text` and `replies`.
- `handoff`: the two file paths, after approval.

Comments block approval unless the reviewer marks them "Doesn't block". Required questions and checklist items block until done.

The handoff's `approvalDigest` is the SHA-256 of the approved file. If `shasum -a 256 plan.mdx` gives another value, the file changed after approval, so ask again.

Muse needs Bun. Pages carry no framework and no remote code. Do not add Agent Native packages or a hosted plan service.
