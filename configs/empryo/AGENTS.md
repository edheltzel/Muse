# Empryo configuration

## Purpose

Define how Empryo discovers and uses the canonical `do-muse` skill from `plugins/Muse/`.

## Ownership

This file owns Empryo-specific installation, discovery, output location, and the boundary between Muse pages and Empryo's native `show` tool.

## Local Contracts

- Install `do-muse` through GAP: `gap add edheltzel/Muse`. The root `gap-utility.toml` lists the skill, and GAP copies it into `~/.agents/skills/do-muse` and `~/.claude/skills/do-muse`. Empryo reads `~/.agents/skills`, so a `gap sync` makes the skill available in every project.
- Do not also copy the skill into `~/.empryo/skills`. Empryo loads that folder first, and GAP warns when a copy there differs from the managed one.
- Empryo has no plugin or slash-command surface. The files under `plugins/Muse/commands/` are workflow reference material; read the matching file and follow it.
- Use the shared request from `plugins/Muse/skills/do-muse/references/invocation.md`; that file is the only owner of host-native explicit syntax.
- Write pages to `.agents/diagrams/<slug>/page.mdx` and open them with `muse open`. Report the file path. Opening a browser depends on the session's permissions.
- A small inline visual (one diagram, one table, a short comparison) belongs in Empryo's native `show` tool. Use `do-muse` when the result is a durable page, a deck, or a review with comments, approval, and agent handoff files. A review can also appear as a card in the chat (`muse show-view`) and on a board.
- `plugins/Muse/skills/do-muse/references/empryo.md` owns the steps for the card, the browser panel and the board, because GAP installs the skill folder without this one. `templates/empryo-plans.json` is the board.
- A card or board never approves. Approval needs the page, which checks the blockers and writes the handoff. The board reads `status:` and does not write it: a write after approval would break `approvalDigest`.
- In the board file, the text typed into a field is `{{state.typed}}`, never `{{value}}`. Empryo 4.3.1 fills in the whole prompt before it inserts the typed text, so a plain `{{value}}` is already empty by then and the feedback is lost. `state.typed` holds the token itself, which survives that first pass.
- Detect an Empryo session by its tools or by an ancestor process at `~/.empryo/bin/empryo`. `~/.empryo` existing only means Empryo is installed.

## Work Guidance

Ask `Use do-muse to <task>`. Also reach for `do-muse` when the user says "visualize this", "visualize a plan", "make it visual", "show me this visually", or "explain this visually".

## Verification

`vp run test tests/empryo-view.test.ts` checks the card data, `muse record`, the status and the board file. After a change to the card or the board, also show both in Empryo: `empryo cells list` in a project with the board must list it without a problem.

To drive the desktop app without macOS permissions, start its binary with `--remote-debugging-port=<port> --workspace <folder>` on a throwaway project. If Empryo is already open, ask the user first; never quit it yourself. An engine keeps running after its window closes, and a new window that reuses it may have no browser panel (`engine.reverse-no-client`). Before a second run, stop only the engine whose working folder is the throwaway project, and leave every other engine alone.

## Child DOX Index
