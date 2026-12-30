---
title: Muse roadmap - combined plan
date: 2026-12-28
status: built, in review; U27 needs a desktop run, U28 is blocked
human version: docs/plans/2026-12-28-muse-roadmap-plan.human.md
merges:
  - muse-coding-agent-roadmap.md (M1 to M14)
  - docs/plans/2026-12-14-muse-roughdraft-addendum.md (section 6, phases 3 to 8)
  - docs/plans/2026-12-16-muse-poncho-renderer.md (slice S8)
---

# Muse roadmap - combined plan

## Outcome

Muse has one renderer (Poncho), one review command (`muse open`) and one record (the reviewed file). On top of that it gets live agent replies, versions, better reading tools, printable offline slides, and the Empryo and DoSkills installs.

This plan sets the order of all open Muse work. The addendum and renderer plan stay the reference for file format, component contract and accessibility rules. Where the order differs, this plan wins.

## Decisions

Carried over, not reopened:

- The source file is the record. Review data is RFM 0.2 marks plus endmatter, and `.md` files stay openable in Roughdraft (R1, R2, addendum section 4).
- No text editing in the page (R3). Approve writes a sealed `agent-handoff.*`; Done Reviewing never means approval (R4).
- `muse open` takes any `.md` or `.mdx` path (R5, R8). Live chat waits until the review loop passes on Claude Code, Codex, Pi and OMP (R6).
- Old component names break with an error that names the new part (renderer plan, Q4). React runs only at build time.

Ed, 2026-12-28:

| # | Question | Decision |
| --- | --- | --- |
| D1 | Do comments block approval? | Yes by default, with a per-comment "doesn't block" switch |
| D2 | Approve with open notes? | Yes. Non-blocking notes are copied into the handoff |
| D3 | Feedback when changes are requested | In the JSON `muse open` returns. No new file. `agent-handoff.*` keeps meaning "approved" |
| D4 | Restoring a version | Compare in the page, restore with a command |
| D5 | Password on shared pages | Encrypt the page; the browser unlocks it |

Technical choices made here:

| # | Choice | Reason |
| --- | --- | --- |
| T1 | `muse open` gains approval (U5) before the old stack is deleted (U6) | Approval exists only in the old stack today |
| T2 | The old server gets only cheap hardening (U3), no CSP work | U6 deletes it, and the Poncho page already has a hash-locked CSP |
| T3 | `canvas.mdx` and `visual-explainer.json` are retired in U6 with an error that says where the content goes | They existed because the two part sets could not share a page. After U4 they can; metadata moves to frontmatter |
| T4 | Muse-only comment data (intent, blocks, block, target, resolution) lives under one top-level `muse:` endmatter key, by comment id | RFM keeps unknown keys. A second `comments:` entry for an inline comment is a duplicate id |
| T5 | `plan.md` and `plan.mdx` write `agent-handoff.*`; any other file writes `<stem>.agent-handoff.*` | Two reviewed files in one folder would overwrite each other |
| T6 | Idle means no open page, no waiting agent and no request for 30 minutes. Server record: `~/.muse/server.json` | Needs the live connection from U7, so lifecycle comes after it |
| T7 | An agent reports `done`, `stopped` or `failed` with `muse report`; `taken` is set when feedback is delivered | Nothing carries those states today |
| T8 | Three HTML templates are deleted once their commands are MDX recipes (U13). Only the slide deck stays HTML | Avoids making four templates offline and keeping four diagram viewers |
| T9 | An accepted suggestion is recorded in the file; the agent applies it | Keeps the page read-only |
| T10 | The component explorer moves to `muse open` in its own unit (U5a), on a temporary copy of the showcase | Its browser check must stay green before and after U6, and `muse open` writes into the file it opens |

## Rules for every unit

- One unit, one PR. The units form one stack (`gh stack`), in listed order, bottom layer `muse/roadmap-plan`. Each branch is `muse/u<nn>-<topic>` and each PR shows only its own unit. Changed 2026-12-29 from "branch from `master`": units need the code of earlier units, and nothing merges without Ed.
- Work from U4 on happens in the worktree `.worktrees/roadmap`. The main checkout stays on `muse/roadmap-plan`, which holds this plan and `todo.txt`.
- Commit and push after every unit without asking (Ed, 2026-12-29). When all units are done: adversarial review, fixes, then a red team. PRs open after their review.
- `vp run check` passes, and `runtime.mjs` is rebuilt with `vp run visual-plan:build` when runtime code changed.
- Poncho only: no gradients, glow, shadow tiers, pill badges, syntax rainbows, red/green diff panels, accent body text, colour-only status, staggered animation or per-page fonts.
- Server: bind `127.0.0.1` only, check `Host` on every route and `Origin` on every write, no CORS, no token readable by page scripts, no `allow-scripts` with `allow-same-origin`. Keep the parse5 allowlist.
- Accessibility: renderer plan section 6. UI units are checked with a keyboard and in light and dark, at 375 and 1280 px.
- Existing RFM fixtures and `tests/roughdraft-compat.browser.ts` stay green.
- A different-provider adversarial review runs before each PR.
- Update `CLAUDE.md`/`AGENTS.md` and README in the unit that changes their facts.

`IP/` below means `plugins/Muse/skills/do-muse/tools/interactive-plan/`. `SK/` means `plugins/Muse/skills/do-muse/`.

## Implementation Units

### Phase 1 - Fix what is broken now

### U1. Readable templates and slides
- Depends on: none
- From: M10 (contrast)
- Files: `SK/templates/architecture.html`, `SK/templates/data-table.html`, `SK/templates/mermaid-flowchart.html`, `SK/templates/slide-deck.html`, `SK/references/css-patterns.md`, `SK/references/slide-patterns.md`, `tests/template-contrast.test.ts` (new)
- Change: set `--text-dim` to Poncho's `--muted` (`#6d6a60` light, `#8f8c82` dark) instead of ink at 10%. In the slide deck, use ink for the title, remove the closing gradient, text shadows, backdrop blur and staggered reveals. Fix the same values where the references repeat them.
- Done when: secondary text reaches 4.5:1 in both themes in all four templates, and the slide deck breaks no Poncho rule above.
- Verify: `vp run test tests/template-contrast.test.ts` computes the ratios from the template tokens and fails on the banned slide CSS; it must fail on today's files first.

### U2. Correct skill and command instructions
- Depends on: none
- From: M2
- Files: `SK/SKILL.md`, `SK/references/interactive-plans.md`, `SK/references/review-state.md`, `SK/references/mdx-components.md`, `plugins/Muse/commands/*.md`, `tests/agent-packaging.test.ts`
- Change: remove Plannotator routing. Remove "vary fonts and palette" and red/green instructions from `diff-review`, `generate-web-diagram` and `project-recap`. Fix the share-script paths. Explain that root `comments.json` is a link into `.muse-review/`. Add a short output guide: diagram, plan, recap or slides, and the default when the user names none.
- Done when: `plugins/Muse/` has no Plannotator reference and no command contradicts Poncho.
- Verify: `vp run test tests/agent-packaging.test.ts`, with assertions replaced: no `plannotator`, `vary fonts` or `red/green` under `plugins/Muse/`, and every `share.sh` path named in `SKILL.md` ends in the real path `skills/do-muse/scripts/share.sh`.

### U3. Harden the current plan server
- Depends on: none
- From: M1 (security part)
- Files: `IP/server.ts`, `IP/render.ts`, `IP/render-page.ts`, `tests/review-server-security.test.ts`
- Change: `maxRequestBodySize: 65536`, `X-Frame-Options: DENY` and `Referrer-Policy: no-referrer` on every response. Run the symlink check on normal renders too, not only on parse-error pages.
- Done when: every route refuses a foreign `Host`, a body over 64 KB is refused, and a render through a symlinked output path is refused.
- Verify: `vp run test tests/review-server-security.test.ts`. The Host test covers every route, including `/design/*`, `/assets/*`, `/static-export.html`, `/api/events` and the POST routes.

### Phase 2 - One renderer, one review loop (`rd-p3`, `rd-p4`)

### U4. Questions, checklist and approve as Poncho parts
- Depends on: none
- From: M8 (mixed pages), renderer plan S6 and S8
- Files: `plugins/Muse/components/Ask/`, `Checklist/`, `Approve/` (new), generated registry files, `IP/routing.ts`, `IP/document-client.ts`, `IP/document-review.ts`, `plugins/Muse/design/muse.css`, `tests/review-parts.test.ts` (new)
- Change: add the three parts to the registry with schemas, examples and real form controls. `muse open` saves answers and checks to `answers:` and `checklist:` endmatter keys through the existing version check and lock. `Approve` renders without an action until U5. In a static export, controls are disabled and saved values shown.
- Done when: one `.mdx` holds `StatusBoard`, `Ask`, `Checklist` and `Approve`; answers survive a reload.
- Verify: `vp run registry:check` and `vp run test tests/review-parts.test.ts` (mixed page renders, answers round-trip, a stale version returns 409, file passes the RFM validator).

### U5. Approval in `muse open`
- Depends on: U4
- From: M5, `rd-p4` approval, D1, D2, D3
- Files: `IP/open-review.ts`, `IP/document-client.ts`, `IP/document-review.ts`, `IP/review-write.ts`, `IP/handoff.ts`, `IP/schema.ts`, `tests/open-review.browser.test.ts`, `tests/approval.test.ts` (new)
- Change: each comment gets an intent (`issue`, `suggestion`, `question`, `nitpick`, `todo`, `praise`) and blocks unless switched off. The page offers Approve, Approve with notes when only non-blocking comments are open, and Done Reviewing. Approve writes the sealed handoff, with a digest of the exact file bytes. The returned JSON keeps Roughdraft's fields and adds `outcome` (`approved`, `approved_with_notes`, `changes_requested`) and `items[]`: id, anchor, intent, blocks, required action, status, owner. Done Reviewing returns `changes_requested` when blocking comments are open, and otherwise omits `outcome`.
- Done when: open blocking comments, unanswered required questions or unchecked required items stop approval; Done Reviewing never writes a handoff.
- Verify: `vp run test tests/approval.test.ts tests/open-review.browser.test.ts` covers the three outcomes, plain Done Reviewing, each refusal, a file changed after approval failing its digest check, and two files in one folder keeping separate handoffs.

### U5a. Component explorer on the new stack
- Depends on: U5
- From: M8 (component explorer), renderer plan S8
- Files: `scripts/component-explorer.ts` (new), `scripts/gen-registry.ts`, generated registry files, `IP/render-page.ts`, `IP/explorer-client.ts` (new), `IP/open-review.ts`, `plugins/Muse/design/muse.css`, `package.json`, `tests/component-explorer.browser.ts`, `CLAUDE.md`, `AGENTS.md`, `README.md`
- Change: the explorer page is `showcase.generated.mdx`, with today's catalog on top: search, filter by part family, counts, navigation and Copy MDX. `muse open` gains `--port <n>`. `vp run component-explorer:serve` keeps its name and port 7375, and runs `scripts/component-explorer.ts`: it copies the showcase to a temporary folder and opens the copy with `--no-open --print-url`, because `muse open` writes review data into the file it opens. `vp run component-explorer:render` writes the static export. The browser check starts the server through that script, not `server.ts`.
- Done when: `tests/component-explorer.browser.ts` no longer uses `server.ts` or the old fixture, and still checks each of these in light and dark, on desktop and phone: catalog counts against the registry, search, filter, pointer navigation, search not covered on a phone, fonts, a rendered diagram with working zoom, and no remote requests. It also still checks saved answers and checklist, a change request, approval with its handoff, a static export that writes nothing, and cleanup of server, browser and files.
- Verify: `vp run component-explorer:test-browser` prints "component explorer browser contract passed"; `vp run registry:check` passes after it, which proves the tracked showcase was not edited; a manual `vp run component-explorer:serve` opens on port 7375.

### U6. Remove the old renderer and server
- Depends on: U5a
- From: M8, renderer plan S8, T3
- Files: delete `IP/client.ts`, `IP/components.ts`, `IP/server.ts`, `IP/state-store.ts`, `plugins/Muse/design/review.css`, `SK/templates/interactive-plan-shell.html`, `SK/references/review-state.md`. Edit `IP/render.ts`, `IP/render-page.ts`, `IP/review-render.ts`, `IP/routing.ts`, `IP/mdx-loader.ts`, `IP/shared.ts`, `IP/schema.ts`, `IP/handoff.ts`, `IP/assets.ts`, `IP/open-review.ts`, `IP/runtime-entry.ts`, `package.json`, `vite.config.ts`, `plugins/Muse/commands/`, `SK/SKILL.md`, `SK/references/`, `CLAUDE.md`, `AGENTS.md`, `README.md`, `tests/`
- Change: every page uses `render-page.ts`. `muse open <folder>` opens its `plan.mdx` or `plan.md`; the `serve` runtime command is removed. Old names, `canvas.mdx` and `visual-explainer.json` give an error with file, line where there is one, and replacement. Move fixtures to the new parts. The handoff reads `Steps`, `DecisionMatrix`, `Checklist` and `RiskRegister`. Move what still depends on the deleted files:
  - `escapeHtml` moves from `components.ts` to `shared.ts`; `render-page.ts` and `review-render.ts` import it.
  - `vp run visual-plan:serve <path> [port]` runs `muse open <path> --no-open --print-url --port <port>`; `visual-plan:render` runs the runtime's `render`.
  - `tests/offline-mermaid.browser.ts` renders a `Mermaid` part through `render-page.ts` and still blocks the network. The bundled browser Mermaid file and `mermaid:vendor:check` stay, because U24 uses the file for slides.
  - `tests/review-server-security.test.ts` runs its loopback, `Host`, `Origin`, body-size, symlink and raw-HTML cases against `muse open`.
  - `vp build` loses its only input, the shell template. Remove the `build` script and the Vite build section; `visual-plan:build` only builds `runtime.mjs`.
- Done when: no runtime path writes `plan-state.json` or `comments.json`, and nothing imports a deleted file. `check` still runs the unit tests, vendor check, runtime build and all three browser checks (explorer, offline Mermaid, Roughdraft). The PR lists each behaviour covered by the old test files and where it is now tested, or why it is gone.
- Verify: `vp run check`, with the success line of all three browser checks in the PR; `vp run test tests/poncho-default.test.ts` with one case per old name, canvas and manifest; `vp run visual-plan:serve` on a fixture folder answers on the given port; bundle size before and after in the PR.

### U7. Live page updates
- Depends on: U6
- From: M3 (page part)
- Files: `IP/open-review.ts`, `IP/document-client.ts`, `IP/render-page.ts`, `tests/live-update.browser.test.ts` (new)
- Change: watch the file and send an event over SSE under the capability URL. The page swaps the changed blocks by `data-block-id`, and falls back to a reload that restores the scroll anchor. Saving a comment no longer reloads. A parse error shows a notice and keeps the last good page.
- Done when: editing the file updates the page, and the scroll position and unsent text stay.
- Verify: `vp run test tests/live-update.browser.test.ts` edits above, inside and below the viewport with a half-written comment open, saves by rename as editors do, and breaks then fixes the MDX.

### U8. Comment popover
- Depends on: U7
- From: M4 (prose part)
- Files: `IP/document-client.ts`, `IP/document-review.ts`, `plugins/Muse/design/muse.css`, `tests/comment-popover.browser.test.ts` (new)
- Change: selecting text opens a popover with comment, suggest, intent and "doesn't block". Allow selections over several lines and passages that occur more than once, using the selected block and offset. Closing or leaving with unsent text asks "Keep editing" or "Discard".
- Done when: a reviewer can comment on any prose with a mouse or only a keyboard.
- Verify: `vp run test tests/comment-popover.browser.test.ts` covers multi-line, repeated text, keyboard-only use, and the unsent guard on close and on navigation.

### U9. Comments on tables, diagrams and changed text
- Depends on: U8
- From: M4 (anchors)
- Files: `IP/document-client.ts`, `IP/document-review.ts`, `IP/review-render.ts`, `IP/anchoring.ts` (new, ported from tag `archive/collaboration-surface`), `tests/anchoring.test.ts` (new)
- Change: a table cell or diagram node stores `block` and `target` (T4). On each render a block comment is `exact`, `moved` or `orphaned`. Moved shows "spot may have changed"; orphaned goes to an Unplaced list.
- Done when: no comment ever disappears after an edit.
- Verify: `vp run test tests/anchoring.test.ts` covers a moved row, renamed column, deleted block, renamed node, and a repeated quote.

### U10. Background server and agent commands
- Depends on: U7
- From: M1 (lifecycle), M12 (reply command), M14 (`muse doctor`), `rd-p4`
- Files: `IP/open-review.ts`, `IP/server-lifecycle.ts` (new), `IP/document-review.ts`, `IP/runtime-entry.ts`, `tests/server-lifecycle.test.ts` (new), `tests/agent-commands.test.ts` (new)
- Change: `muse start`, `status`, `stop`, `watch --timeout` and `doctor`, with Roughdraft's names and JSON. `open` uses the running server or starts one. `watch` resumes from a sequence number. `doctor` checks Bun, the runtime bundle, the server record and a browser. Idle rule: T6. Add `muse reply <file> <id> --message <text>` and `muse resolve <file> <id>` for agents. Both use the page's `saveFeedback` path (lock, version check, RFM validation), which must take the author instead of always writing "Reviewer". They work with or without a running server; an open page shows the change through U7.
- Done when: a stale record or a reused process id never makes `stop` kill another process, and an agent can reply and resolve from the command line.
- Verify: `vp run test tests/server-lifecycle.test.ts tests/agent-commands.test.ts`. The first covers start, status, stop, stale record, reused pid, idle exit with a short test timeout, no exit while a page is open, and resume after a timed-out wait. The second covers reply and resolve with no server and with an open page, the agent's name on the reply, an unknown id, and a file changed during the write.

### U11. Four-host check
- Depends on: U9, U10
- From: `rd-p4` milestone, R6
- Files: `configs/`, `SK/references/invocation.md`, `docs/plans/2026-12-28-muse-roadmap-plan.md` (results table)
- Change: run the same script in Claude Code, Codex, Pi and OMP: the agent opens a file at any path, waits, receives JSON, and uses `muse reply` and `muse resolve` (U10); the reviewer then approves in the page (U5). Fix host-specific limits.
- Done when: all four hosts pass. Phase 4 does not start before this.
- Verify: a dated table in this file with host, version, command, returned JSON and result.

Results, 2026-12-29. Each host ran the same prompt without a person: `muse open <file> --json --timeout 60`, edit the text as the comment asked, `muse reply`, `muse resolve`, `muse open` again. A scripted browser played the reviewer: it commented on one sentence, then approved. The path had spaces and was outside any repository.

| Host | Version | Command | Last JSON | Result |
| --- | --- | --- | --- | --- |
| Claude Code | 2.1.358 | `claude -p --allowedTools "Bash(muse:*)" Read Edit` | `outcome: approved`, 1 comment resolved, 1 reply by claude | Pass |
| Codex | 0.160.0 | `codex exec -s workspace-write` | exit 1, sandbox blocked `~/.muse` | Fail, then fixed |
| Codex | 0.160.0 | same, with network access and `~/.muse` writable | `outcome: approved`, 1 comment resolved, 1 reply by codex | Pass |
| Pi | 1.12.0 | `pi -p` | `outcome: approved`, 1 comment resolved, 1 reply by pi | Pass |
| OMP | 19.8.6 | `omp -p --auto-approve` | `outcome: approved`, 1 comment resolved, 1 reply by omp | Pass |

Found and fixed: a sandbox failure now says what to allow; a server that was started inside a sandbox refuses documents it cannot save next to; `summary.unresolved` no longer counts replies.

### Phase 3 - MCP, skill and recipes (`rd-p5`)

### U12. MCP server
- Depends on: U11
- From: M14 (MCP), `rd-p5`
- Files: `IP/mcp.ts` (new), `IP/runtime-entry.ts`, `tests/mcp.test.ts` (new)
- Change: `muse mcp` over stdio with Roughdraft's six tools (open documents, review index, pending feedback, watch events, reply, resolve) plus render. It calls the same functions as the CLI.
- Done when: the U11 script passes through MCP in one host.
- Verify: `vp run test tests/mcp.test.ts` runs initialize, tools list and each tool, and checks a malformed request returns an error.

### U13. Thin skill and MDX recipes
- Depends on: U2, U12
- From: `rd-p5`, M14 (auto-open), T8
- Files: `SK/SKILL.md`, `SK/references/`, `plugins/Muse/commands/`, `configs/`, `README.md`, `tests/recipes.test.ts`, `tests/agent-packaging.test.ts`; delete `SK/templates/architecture.html`, `data-table.html`, `mermaid-flowchart.html` and `SK/references/css-patterns.md`
- Change: all six commands write MDX with registry parts and end by running `muse open`, which opens the browser. Keep the U2 output guide. Remove the three templates and their references.
- Done when: `SKILL.md` is under 200 lines and slides are the only HTML-template output.
- Verify: `vp run test tests/recipes.test.ts tests/agent-packaging.test.ts` renders one example per command and checks the line count and that no deleted path is mentioned.

### U14. PR walkthrough and line comments
- Depends on: U9, U13
- From: M13
- Files: `plugins/Muse/commands/pr-walkthrough.md` (new), `plugins/Muse/components/Diff/`, `IP/document-client.ts`, `IP/document-review.ts`, `tests/pr-walkthrough.test.ts` (new), `README.md`
- Change: a recipe with fixed sections: problem, behaviour before and after, changed-file map, architecture notes, checks already run, manual checks left, known limits, open questions. It is stamped "Made from commit <sha>" and says it is a review map, not merge authority. Architecture files come first. `Diff` lines and ranges accept comments through `target`.
- Done when: a walkthrough made from a real Muse PR has every section, and each claim links to a file.
- Verify: `vp run test tests/pr-walkthrough.test.ts` fails on a missing section, stamp or link, on a link to a file that does not exist, and on a "check already run" without a command and result; it also round-trips a line-range comment.

### Phase 4 - Live agent (`rd-p6`)

### U15. Agent presence and delivery status
- Depends on: U11
- From: M3 (delivery), T7
- Files: `IP/open-review.ts`, `IP/server-lifecycle.ts`, `IP/runtime-entry.ts`, `IP/document-client.ts`, `tests/delivery.test.ts` (new)
- Change: the page shows whether an agent is listening. Each send shows `waiting`, `taken`, `done`, `stopped` or `failed`. `muse report <sequence> <state>` sets the last three. A wait that drops before delivery stays `waiting`. With no agent, the page says so and offers the command to run and the feedback to copy.
- Done when: every send has one correct state, also after a page reload.
- Verify: `vp run test tests/delivery.test.ts` covers each state, no listener, a dropped wait and an unknown sequence.

### U16. Agent replies and decision records
- Depends on: U15
- From: M12
- Files: `IP/review-write.ts`, `IP/open-review.ts`, `IP/document-client.ts`, `IP/review-render.ts`, `tests/agent-reply.test.ts` (new)
- Change: builds on `muse reply` and `muse resolve` from U10. A `question` comment reaches the agent as "answer, don't edit". The page separates answered from unanswered questions. `muse resolve --note` and the page's Resolve can carry a short note. A decision record holds the chosen option, why others lost, who decided and when; answered questions form a dated log.
- Done when: answering changes review data only, never the document text.
- Verify: `vp run test tests/agent-reply.test.ts` compares the text with marks and endmatter removed before and after, and checks the reply shows in Roughdraft for `.md`.

### U17. Chat drawer and copy as prompt
- Depends on: U16
- From: `rd-p6`, M13 (copy)
- Files: `IP/live-chat.ts` (new), `IP/open-review.ts`, `IP/document-client.ts`, `plugins/Muse/design/muse.css`, `tests/live-chat.browser.test.ts` (new)
- Change: rebuild the drawer from `archive/collaboration-surface` on Poncho. Chat is transport and stays out of the file. One button copies all open comments, with file, anchor and intent, as a prompt.
- Done when: reader and agent can talk while the page is open, and closing the drawer keeps an unsent message.
- Verify: `vp run test tests/live-chat.browser.test.ts` covers both directions, reconnect without duplicates, HTML in a message shown as text, and the copied prompt.

### U18. Plans that fill in live
- Depends on: U7, U13
- From: M7
- Files: `plugins/Muse/components/Pending/` (new), generated registry files, `IP/document-client.ts`, plan and recap commands, `tests/live-update.browser.test.ts`
- Change: `<Pending title="...">` marks an unwritten section. The agent opens the skeleton, then writes sections in any order. Approval is refused while one remains.
- Done when: sections appear in place without moving what the reader is looking at.
- Verify: the browser test fills three sections out of order while scrolled to the middle and checks the scroll anchor and the approval refusal.

### Phase 5 - Reading and versions

### U19. Versions, restore and save conflicts
- Depends on: U7
- From: M6, D4
- Files: `IP/revisions.ts` (new), `IP/open-review.ts`, `IP/document-review.ts`, `IP/document-client.ts`, `IP/runtime-entry.ts`, `tests/revisions.test.ts` (new)
- Change: `muse checkpoint` saves a version with summary, optional note and author; each Done Reviewing or Approve saves one too. Versions live in `.muse-review/<file name>/`. `muse restore <file> <version>` first saves the current text, then writes the old text as a new version. A save on a changed file shows both versions side by side and keeps the reviewer's text.
- Done when: restoring never removes a version, and no save overwrites a newer file.
- Verify: `vp run test tests/revisions.test.ts` covers restore, restore of a restore, a crash between snapshot and write, two writers at once, and a file changed during restore.

### U20. Compare versions and track what was seen
- Depends on: U19
- From: M6 (diff), M9 (seen)
- Files: `IP/revision-diff.ts` (new), `IP/open-review.ts`, `IP/document-client.ts`, `plugins/Muse/design/muse.css`, `tests/revision-diff.test.ts` (new)
- Change: a version switcher at the same URL, and a compare view between any two versions using `ins`, `del` and printed words, not red and green panels. Each section has a Seen toggle with "3 of 9 seen"; a later change marks it "Changed since you saw it". Seen state is per browser.
- Done when: a reviewer can review only what changed since last time.
- Verify: `vp run test tests/revision-diff.test.ts` covers an added, removed, moved and unchanged section, and a changed section losing its seen mark.

### U21. Outline and margin threads
- Depends on: U9
- From: M9
- Files: `IP/render-page.ts`, `IP/document-client.ts`, `IP/review-render.ts`, `plugins/Muse/design/muse.css`, `tests/review-navigation.browser.test.ts` (new)
- Change: a sticky outline marks the current section, and sections fold. On wide screens threads sit in the margin; on narrow screens they stay inline. Next and previous open comment work by button and key. Resolved threads fold to one line.
- Done when: jumping to a comment in a folded section opens it, and shortcuts do nothing while typing.
- Verify: `vp run test tests/review-navigation.browser.test.ts` at 375 and 1280 px, including overlapping threads and no-script reading.

### U22. Wide content, table copy and source preview
- Depends on: U6
- From: M9 (tables), M14 (source drawer)
- Files: `plugins/Muse/components/Table/`, `Code/`, `Diff/`, `FileTree/`, `IP/render-page.ts`, `IP/document-client.ts`, `IP/source-preview.ts` (new), `plugins/Muse/design/muse.css`, `tests/wide-content.browser.test.ts` (new)
- Change: tables and diagrams scroll sideways inside their own box with a faded edge that shows only when there is more. Tables copy as Markdown or PNG. A referenced repository file opens in a side drawer; the text is embedded at build time, so the server gets no file-reading route. Only tracked files inside the repository, up to 200 KB each, are embedded.
- Done when: the page itself never scrolls sideways at 375 px.
- Verify: `vp run test tests/wide-content.browser.test.ts` covers overflow, both copies, pipes in cells, and refusal of paths outside the repository, symlinks and ignored files such as `.env`.

### Phase 6 - Slides, diagrams and sharing

### U23. One diagram viewer
- Depends on: U13
- From: M11
- Files: `IP/diagram-client.ts`, `plugins/Muse/components/Mermaid/`, `SK/templates/slide-deck.html`, `tests/diagram-controls.browser.test.ts`
- Change: after U6 and U13 two viewers are left. Add fit, `1:1`, wheel zoom, pinch and double-click to fit to `diagram-client.ts`, keep its in-place expand, focus trap and Escape, and use it in the slide deck.
- Done when: documents and slides have the same controls and keys.
- Verify: `vp run test tests/diagram-controls.browser.test.ts` runs the same cases on both, and checks that zooming in a slide does not change slides.

### U24. Slides: offline, print and links
- Depends on: U1, U23
- From: M10, M14 (offline), `muse-templates-offline-mermaid`
- Files: `SK/templates/slide-deck.html`, `SK/references/slide-patterns.md`, `SK/references/libraries.md`, `IP/inline-assets.ts` (new), `IP/runtime-entry.ts`, `tests/slides.browser.test.ts` (new)
- Change: `muse inline <deck.html>` puts the bundled fonts, the pinned Mermaid and the diagram viewer into the file, and fails on any remaining remote asset. No CDN or ELK import stays. Print puts one slide on each page. `#slide-<id>` survives reordering, `#slide-<n>` goes by position, `.only` hides the controls.
- Done when: a deck works with the network off and prints one page per slide.
- Verify: `vp run test tests/slides.browser.test.ts` blocks the network, prints to PDF and counts pages, and reorders slides then follows an id link.

### U25. Layout check and contact sheet
- Depends on: U24
- From: M10 (check), M14 (contact sheet), `rd-p6` layout audit
- Files: `IP/layout-audit.ts` (new, ported from `archive/collaboration-surface`), `IP/runtime-entry.ts`, `tests/layout-audit.browser.test.ts` (new)
- Change: `muse check <file>` opens a page or deck in the installed Chrome and reports clipped text, overlaps and contrast under 4.5:1, each with a link to its slide or block. Errors give exit code 1. `--sheet <png>` saves a contact sheet. Without Chrome it says so and exits 2; it never reports a pass.
- Done when: the slide recipe runs the check before it hands over a deck.
- Verify: `vp run test tests/layout-audit.browser.test.ts` has one broken fixture per kind and one clean deck.

### U26. Safer sharing
- Depends on: U24
- From: M14 (sharing), D5
- Files: `SK/scripts/share.sh`, `SK/scripts/encrypt-page.ts` (new), `SK/SKILL.md`, `tests/share.test.ts` (new)
- Change: every share sends `X-Robots-Tag: noindex`. With `MUSE_SHARE_PASSWORD` set, the page is encrypted (AES-GCM, key from PBKDF2 with a random salt) and the browser asks for the password. An empty password is an error. The password is never an argument, in output or in a file.
- Done when: the uploaded file holds no readable page text when a password is set.
- Verify: `vp run test tests/share.test.ts` uses a fake `vercel` command, and checks the header config, a right and a wrong password, and that neither the password nor the page text is in the upload or the log.

### Phase 7 - Installs (`rd-p7`, `rd-p8`)

### U27. Empryo
- Depends on: U13
- From: `rd-p7`
- Files: `configs/empryo/`, `IP/show-view.ts` (new), `SK/SKILL.md`, `tests/empryo-view.test.ts` (new)
- Change: a `show` view built from the review index, a canvas morph over `.agents/visual-plans/` and `.agents/visual-recaps/` with status from frontmatter, and the browser panel opening `muse open`.
- Done when: a plan opens inline and on the canvas, and feedback from either lands in the file and the chat.
- Verify: `vp run test tests/empryo-view.test.ts` for the view data, plus a dated manual run in Empryo recorded in this file.

Status, 2026-12-29: **not finished.** The code is pushed. The desktop part of the manual run is missing.

| Part | Result |
| --- | --- |
| Card in the chat | Pass. Empryo 4.3.1, terminal UI, Opus 5.6. The agent showed the card, "One region" was picked, the next message carried it, and `muse record` wrote it into `plan.mdx` |
| Board | Not run. `empryo cells list` accepts the file and lists both feeds. No card was seen on a canvas |
| Browser panel | Not run |

The desktop app could not be driven: macOS gives Paseo neither Screen Recording nor Accessibility. To finish: copy `templates/empryo-plans.json` to `.empryo/morphs/muse-plans.json` in a project with a plan, turn it on, press **Review** on a card, send feedback, and check that it is in the file and in the chat.

Changed from the plan: the board does not write `status:`. A write after approval would break `approvalDigest`, so Muse sets the status in the save that sends or approves a review.

### U28. DoSkills and GAP
- Depends on: U13
- From: `rd-p8`, Q11
- Files: DoSkills and GAP repositories, each in its own PR; `gap-utility.toml`
- Change: add the thin `do-muse` to DoSkills and replace its Plannotator links. Starts after the DoSkills layout cleanup lands.
- Done when: `gap sync` installs `do-muse`, and the loop skills send reviews to it.
- Verify: a `gap sync` rehearsal on a copy of HOME, then `gap status` with no drift.

## Final reviews, 2026-12-29

U1 to U3 were reviewed when they were built. For U4 to U27, GPT-6.1 reviewed the whole stack in five parts and then red-teamed it in three rounds, the last two on the fixes. The code was written by Claude.

| Round | Found | Fixed | Where |
| --- | --- | --- | --- |
| Adversarial review | 23 | 21 | `muse/review-fixes` |
| Red team | 14 | 12 | `muse/red-team-fixes` |

The fixes are two layers on top of the units. Every layer changes `runtime.mjs`, so fixes inside the older layers would conflict in each layer above.

Not changed, with the reason:

- `muse inline` refuses a deck that shows `fetch("https://...")` inside a JavaScript string. It names the address, and the deck is not damaged.
- An editor that writes between Muse's last check and its rename is overwritten. The file system has no compare-and-rename. It is written down as a limit.
- U19 says that each Done Reviewing or Approve saves a version. When `.muse-review` cannot be written, the review still counts and the reviewer and the agent see a warning. The document is the record; the version is a copy.
- Answers and ticks saved by earlier builds of this stack have to be given again. No released Muse wrote them.

## Coverage

| Source | Units |
| --- | --- |
| M1 | U3, U10; the CSP part is met by U6 |
| M2 | U2 |
| M3 | U7, U15 |
| M4 | U8, U9 |
| M5 | U5 |
| M6 | U19, U20 |
| M7 | U18 |
| M8 | U4, U5a, U6 |
| M9 | U20, U21, U22 |
| M10 | U1, U24, U25 |
| M11 | U23 |
| M12 | U10 (reply and resolve commands), U16 |
| M13 | U14, U17 |
| M14 | U10, U12, U13, U22, U24, U25, U26 |
| `rd-p3` (S8) | U4, U5a, U6 |
| `rd-p4` | U4 to U11 |
| `rd-p5` | U12, U13 |
| `rd-p6` | U15, U16, U17, U25 |
| `rd-p7`, `rd-p8` | U27, U28 |

## Holds

- Poncho PRs [#3](https://github.com/edheltzel/Poncho/pull/3) and [#4](https://github.com/edheltzel/Poncho/pull/4) are open and need Ed's merge. Muse pins a Poncho commit, so no unit waits; re-copy `patterns/` after they merge.
- U28 waits for the DoSkills layout cleanup.
- Merges, releases and pushes outside a PR branch need Ed's approval.

## Out of scope

- Presenter view and slide thumbnails (optional in the roadmap).
- Text editing in the page, freehand drawing, diagram editing, and Mermaid sketch-over.
- Hosted service, accounts, analytics, LAN or Tailscale access, live-app proxying, multi-agent inbox, PPTX, MP4 or GIF export.
- Dropping Cursor and OpenClaw configs and re-linking the GitHub fork (scope Q8, Q9): approved earlier, separate from this plan.
- Moving old `plan-state.json` and `comments.json` data: no users remain (addendum section 7).

## todo.txt

Open tasks in `todo.txt`. A phase task closes when its `units:` are done.

```text
2026-12-14 Muse rd-p3 renderer: @mdx-js/mdx compile, component registry on Poncho, React SSR to static HTML, build-time Mermaid, CSP +muse id:rd-p3 dep:rd-p2 status:in-progress note:docs/plans/2026-12-16-muse-poncho-renderer.md s0:in-review s0-pr:https://github.com/edheltzel/Poncho/pull/3 poncho:mito/poncho-status-chips@984b667 s0-review:r2-pass report:.empryo/tmp/poncho-s0/index.html s1:in-review s1-pr:https://github.com/edheltzel/Poncho/pull/4 poncho-s1:mito/poncho-charts@924fd88 s1-review:r5-pass s1-limits:3-edge-accepted s1-limits-doc:poncho/patterns/README.md#chart-known-limits pr:https://github.com/edheltzel/Muse/pull/21 units:U4,U5a,U6 plan:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md
2026-12-14 Muse rd-p4 review loop and CLI: Bun server (loopback, token, Host check, stale-write), muse open any .md/.mdx path, vanilla client, Done Reviewing and Approve +muse id:rd-p4 dep:rd-p3 status:in-progress branch:muse/marks-integration open:md+mdx-feedback-done check:1073-pass-twice report:.worktrees/marks-integration/tests/open-review.browser.test.ts remaining:approval+daemon+four-host pr:https://github.com/edheltzel/Muse/pull/21 open:r1-fixes units:U4-U11 plan:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md
2026-12-14 Muse rd-p5 MCP and skill: six MCP tools on the same core, thin do-muse skill, commands as MDX recipes +muse id:rd-p5 dep:rd-p4 units:U12-U14 plan:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md
2026-12-14 Muse rd-p6 live chat and extras: chat drawer, presence, long-poll, copy as prompt, layout audit (after rd-p4 passes on all four hosts) +muse id:rd-p6 dep:rd-p4 units:U15-U18,U25 plan:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md
2026-12-14 Muse rd-p7 Empryo: show view from the review index, canvas morph over .agents/muse, browser panel opens muse open +muse id:rd-p7 dep:rd-p5 units:U27 plan:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md
2026-12-14 Muse rd-p8 DoSkills and GAP: thin do-muse install via gap sync, replace Plannotator links +muse id:rd-p8 dep:rd-p5 units:U28 plan:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md
2026-12-23 Muse: do-muse templates (mermaid-flowchart.html, slide-deck.html) and references/libraries.md still load Mermaid and ELK from the jsDelivr CDN; vendor or inline them so generated pages work offline +muse id:muse-templates-offline-mermaid dep:muse-offline-mermaid units:U24 plan:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md
2026-12-28 Muse U1 Readable templates and slides +muse id:muse-u1 note:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md status:built-uncommitted
2026-12-28 Muse U10 Background server and agent commands +muse id:muse-u10 dep:muse-u7 note:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md
2026-12-28 Muse U11 Four-host check +muse id:muse-u11 dep:muse-u9 dep:muse-u10 note:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md
2026-12-28 Muse U12 MCP server +muse id:muse-u12 dep:muse-u11 note:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md
2026-12-28 Muse U13 Thin skill and MDX recipes +muse id:muse-u13 dep:muse-u2 dep:muse-u12 note:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md
2026-12-28 Muse U14 PR walkthrough and line comments +muse id:muse-u14 dep:muse-u9 dep:muse-u13 note:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md
2026-12-28 Muse U15 Agent presence and delivery status +muse id:muse-u15 dep:muse-u11 note:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md
2026-12-28 Muse U16 Agent replies and decision records +muse id:muse-u16 dep:muse-u15 note:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md
2026-12-28 Muse U17 Chat drawer and copy as prompt +muse id:muse-u17 dep:muse-u16 note:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md
2026-12-28 Muse U18 Plans that fill in live +muse id:muse-u18 dep:muse-u7 dep:muse-u13 note:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md
2026-12-28 Muse U19 Versions, restore and save conflicts +muse id:muse-u19 dep:muse-u7 note:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md
2026-12-28 Muse U2 Correct skill and command instructions +muse id:muse-u2 note:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md status:built-uncommitted
2026-12-28 Muse U20 Compare versions and track what was seen +muse id:muse-u20 dep:muse-u19 note:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md
2026-12-28 Muse U21 Outline and margin threads +muse id:muse-u21 dep:muse-u9 note:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md
2026-12-28 Muse U22 Wide content, table copy and source preview +muse id:muse-u22 dep:muse-u6 note:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md
2026-12-28 Muse U23 One diagram viewer +muse id:muse-u23 dep:muse-u13 note:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md
2026-12-28 Muse U24 Slides: offline, print and links +muse id:muse-u24 dep:muse-u1 dep:muse-u23 note:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md
2026-12-28 Muse U25 Layout check and contact sheet +muse id:muse-u25 dep:muse-u24 note:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md
2026-12-28 Muse U26 Safer sharing +muse id:muse-u26 dep:muse-u24 note:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md
2026-12-28 Muse U27 Empryo +muse id:muse-u27 dep:muse-u13 note:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md
2026-12-28 Muse U28 DoSkills and GAP @waiting DoSkills layout cleanup must land +muse id:muse-u28 dep:muse-u13 note:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md
2026-12-28 Muse U3 Harden the current plan server +muse id:muse-u3 note:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md status:built-uncommitted
2026-12-28 Muse U4 Questions, checklist and approve as Poncho parts +muse id:muse-u4 note:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md
2026-12-28 Muse U5 Approval in `muse open` +muse id:muse-u5 dep:muse-u4 note:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md
2026-12-28 Muse U5a Component explorer on the new stack +muse id:muse-u5a dep:muse-u5 note:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md
2026-12-28 Muse U6 Remove the old renderer and server +muse id:muse-u6 dep:muse-u5a note:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md
2026-12-28 Muse U7 Live page updates +muse id:muse-u7 dep:muse-u6 note:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md
2026-12-28 Muse U8 Comment popover +muse id:muse-u8 dep:muse-u7 note:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md
2026-12-28 Muse U9 Comments on tables, diagrams and changed text +muse id:muse-u9 dep:muse-u8 note:/Users/ed/Developer/Atlas/Muse/docs/plans/2026-12-28-muse-roadmap-plan.md
```

Review complete
