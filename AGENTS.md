# Muse Agent Guide

This file is the repository-local reference for coding agents working on Muse.

## Current stack

- Runtime and package manager: Bun, pinned by `packageManager: "bun@1.3.14"`.
- Toolchain entry point: Vite+ via `vp` and local `vite-plus`.
- Build config: `vite.config.ts` using `defineConfig` from `vite-plus`.
- Tests: Bun test runner through `vp run test`.
- Interactive review pages: vanilla TypeScript, HTML, and CSS. React runs only during MDX server rendering. No Agent Native.

## Required commands

Use Vite+ commands from the repository root:

```bash
vp install
vp run test
vp run visual-plan:build
vp run component-explorer:render
vp run component-explorer:serve
```

Dependency changes go through Vite+:

```bash
vp add -D <package>
vp remove <package>
vp install
```

Do not use `npm`, `npx`, `pnpm`, or `yarn` in this repo. Vite+ delegates to Bun because the root `packageManager` field is pinned to Bun.

## OMP plugin contract

`plugins/Muse/` is also the OMP, Claude Code, and Codex plugin root. Keep its `plugin.json` version in sync with root `package.json`, `plugins/Muse/.claude-plugin/plugin.json`, `plugins/Muse/.codex-plugin/plugin.json`, `plugins/Muse/skills/do-muse/SKILL.md`, and `.claude-plugin/marketplace.json`. Plugin machine and display identity must stay lowercase `muse` in every plugin/marketplace manifest; OMP silently drops catalog entries with uppercase machine names. The skill id is `do-muse`. The directory name `plugins/Muse` is a path, not the plugin name. Keep host-native explicit syntax confined to `plugins/Muse/skills/do-muse/references/invocation.md`; every other user-facing surface uses the cross-host request `Use do-muse to <task>`.

Use OMP commands for OMP installs:

```bash
omp install github:edheltzel/Muse
omp plugin marketplace add edheltzel/Muse
omp install muse@muse-marketplace
omp install --scope project muse@muse-marketplace
omp plugin list
```

Project scope (`--scope project`) works only for marketplace installs; it is warned-and-ignored for git sources, and `-l` is not a valid flag. `/extensions` is TUI-only — use `omp plugin list` for scripted verification.

Local installs need the root `package.json` manifest: use `omp install .` from the repo root (`omp install ./plugins/Muse` fails). Local marketplace sources need a `./` prefix or an absolute path. Uninstalls must use the full ref: `omp plugin uninstall muse@muse-marketplace` (the bare name reports success without removing a marketplace-scoped install).

Do not document OMP installs with `pi install`; Pi and OMP have separate package managers even though this repo supports both surfaces. Codex user skills belong under `~/.agents/skills`, not the legacy `~/.codex/skills` path; Codex plugins use `.codex-plugin/plugin.json`.

## Architecture map

```text
plugins/Muse/DESIGN.md                         shipped default visual tokens
plugins/Muse/commands/                         slash-command prompt templates
plugins/Muse/skills/do-muse/SKILL.md              primary skill instructions
plugins/Muse/skills/do-muse/references/invocation.md canonical cross-host request and native fallback syntax
plugins/Muse/skills/do-muse/references/           design and authoring references
plugins/Muse/skills/do-muse/templates/            the slide deck, the only HTML output
plugins/Muse/skills/do-muse/tools/interactive-plan/ renderer, review server, handoff
tests/fixtures/interactive-plans/               reproducible MDX review fixtures
```

## Interactive-plan contracts

One MDX or Markdown file is the document and the record of its review. A plan folder looks like this:

```text
plan.mdx                   or plan.md
agent-handoff.*            written by Approve
dist/index.html            written by render
dist/static-export.html    written by render, works offline
```

`canvas.mdx`, `visual-explainer.json` and the parts named in `components/retired.ts` stop the render with an error that says what to write instead. Keep those messages: they are the only migration path.

`review-layer.ts` lifts CriticMarkup marks, `{#id}` and attribute metadata, and the YAML endmatter out of MDX before it compiles (marks in code spans and fences are ignored) and `restoreReviewLayer` puts them back byte for byte and throws if a placeholder is missing or duplicated. Marks are found by RFM's own review index plus standalone highlights, then settled against the parse tree: the marks are removed from the text, the result is parsed (`remark-mdx` for `.mdx`, plain `remark-parse` for `.md`), the protected ranges (code, HTML, JSX tags, `{...}` expressions, ESM, frontmatter) are mapped back to the original offsets, and the scan repeats until the set of marks stops changing. A document that is not valid MDX once its marks are removed makes `liftReviewLayer` throw for `.mdx` input; `.md` input never throws for that reason. Frontmatter counts only at the file start (after an optional BOM), when its first line is not blank and it parses as a YAML mapping. A standalone `{==..==}` highlight is lifted on its own; a highlight pairs only with an immediately following comment. A mark right after an odd run of backslashes takes the backslash into its span. Marks inside image alt text, image/definition references or link destinations and titles are removed from the string field (it keeps the original text) and a review anchor component follows the node (a definition gets it as a separate block that keeps its list or quote prefix); restore needs the original lifted source (a snapshot is kept, so editing `lifted.source` makes restore throw). Marks inside tilde-fenced code in a blockquote are lifted exactly where RFM's index lifts them: the code text stays clean and a block anchor follows the code block (RFM's index itself does not index backtick fences in blockquotes, so Muse leaves those marks literal). Two differences from RFM are intentional and kept as `rfmMissesLive` regression tests: a mark after a code block inside a list item, and a mark between separate code expressions (`{"`"} Text MARK {"`"}`) are lifted although RFM's index misses them. After lifting, `verify` re-parses the mark-free baseline and the lifted source in the same mode and compares block types, headings, lists, quotes, code, link/image fields, resolved references, ESM and frontmatter, with review components removed; on any difference `liftReviewLayer` throws "review mark <id> at line <n> can't be placed safely here" instead of returning a changed document. Restore requires the private snapshot made by `liftReviewLayer`, so clones and edited sources are rejected. Replies Roughdraft 0.1.10 must show are written inline (`{>>text<<}{id="c3" re="c1" by="AI" at="..."}` right after the parent mark, no endmatter entry because a second `c3` would be a duplicate id) by `review-write.ts` `appendMuseReply`; reply bodies kept only in the endmatter are valid RFM but Roughdraft does not display them. Review marks are never passed to the MDX compiler directly. `tests/roughdraft-compat.browser.ts` opens a Muse-written golden file in the pinned `roughdraft` package (headless) and runs in `vp run check`.

`renderPageFile` in `render-page.ts` is the only render path, for a file or a plan folder. Only render trusted MDX: it executes at build time, and its relative imports resolve from the document file. Keep `plugins/Muse/design/DESIGN.md` and the shipped fallback in sync; do not edit the copied patterns.

`review-render.ts` puts private text anchors in place of review marks before the document compiles, and resolves them after rendering. Text that leaves the page (handoffs, answers, options) goes through `ReviewPage.plain` first. Marks belong on question and checklist text, never on ids or policies. Threads, replies and resolves use only lifted marks and endmatter comments, never marks inside protected literals. Both exports must retain thread links without registering author-facing review components. Verify with vp run test tests/poncho-review.test.ts.

The copied Poncho patterns include the local inline-code contrast patch recorded in `plugins/Muse/design/poncho-source.json`. Keep `--ink` on `--soft` until the upstream commit replaces that patch.

Core source files:

- `schema.ts` defines and validates the handoff.
- `design.ts` resolves DESIGN.md (project, `~/.agents/DESIGN.md`, shipped default) and parses hex color tokens for the renderer.
- `mdx-loader.ts` parses frontmatter and turns any failure into a positioned `PlanParseError`. Parsing is strict, with no fallback. Rules and fixes: `references/mdx-components.md` "Parsing is strict MDX".
- `render.ts` writes the parse-error page over both exports and holds the symlink guard every writer uses.
- `document-client.ts` is the review panel script, `document-review.ts` applies one piece of feedback to the file, `review-readiness.ts` decides what blocks approval.
- `runtime-entry.ts` is the source entry for the installed-plugin runtime. `plugins/Muse/muse open <path> --json` uses `open-review.ts` for one trusted document or plan folder. Keep the capability URL off stdout, require loopback Host and matching Origin for mutations, and check source versions under the directory lock. Approve writes the handoff (`agent-handoff.*` for `plan.md` and `plan.mdx`, `<stem>.agent-handoff.*` otherwise) with the SHA-256 of the exact file bytes; Done Reviewing returns feedback, never approval, and `outcome: "changes_requested"` only when a blocking comment is open. Comment intent and "doesn't block" live under the `muse:` endmatter key, written only when they differ from the default. `tests/approval.test.ts` covers this. Verify the bundled command with `vp run test tests/open-review.browser.test.ts`.
- `runtime.mjs` is the committed Bun bundle used from cached plugin copies; `vp run visual-plan:build` must keep it synchronized and self-contained.
- `review-session.ts` is one document under review, `review-host.ts` serves many of them on one port, and `server-lifecycle.ts` runs that host in the background (`~/.muse/server.json`, mode 0600). `muse open` uses the background server; `--port` serves from the command itself, as the scripts and most tests do. A server counts only if it accepts the key in the record, and `stop` asks it to end: never signal a process id from the record. Control routes refuse any request with an `Origin`. Waiting is a loop of short requests. Output is `{ events, timedOut, nextSequence }`, as in Roughdraft. Covered by `tests/server-lifecycle.test.ts`; `tests/support/muse-command.ts` gives a test its own home folder.
- `decision-log.ts` builds the dated record of answered questions from `answers:` and `decisions:` (who, when, why). It is shown on the page and copied into the handoff. A changed answer drops its reason. `muse.<id>.resolution` holds who resolved a comment, when and an optional note. Answering and resolving never touch the document's text: `tests/agent-reply.test.ts`.
- `revisions.ts` keeps versions in `.muse-review/<file name>/<number>.json`, one self-contained file each. Versions are only added, never replaced or removed; a hard link claims the number. On the page, a save on a changed file is repeated on top of the new one, except answers (both texts are shown), passages that changed (both are shown) and Done or Approve (never repeated). Covered by `tests/revisions.test.ts`.
- `revision-diff.ts` compares versions by `##` section, without comments; `version-client.ts` is the page side, with the seen marks. Those live in `localStorage`, which belongs to a port, so the background server prefers port 7376. Covered by `tests/revision-diff.test.ts`.
- `outline.ts` gives headings ids and builds the contents as plain links. `navigation-client.ts` adds folding, the current section, `n`/`p` and the margin: threads keep their place in the DOM and are only positioned, so phones and pages without scripts read them in the list. Covered by `tests/review-navigation.browser.test.ts`.
- `source-preview.ts` embeds referenced repository files while rendering; the server has no route that reads files, and must not get one. Only plain files that git tracks inside the document's repository, never links, ignored files or secrets such as `.env`. `table-client.ts` copies tables. Covered by `tests/wide-content.browser.test.ts`.
- `diagram-client.ts` and `design/diagram-viewer.css` are the only diagram viewer. Documents load them; `muse inline <deck.html>` (`inline-assets.ts`) writes them into the `data-muse-inline` places of a slide deck. Never paste a copy into the template. The same command writes the fonts and the pinned Mermaid, and fails when the deck loads anything remote. The slide engine exists only in `templates/slide-deck.html`; `references/slide-patterns.md` points to it. Both are tested with the same cases in `tests/diagram-controls.browser.test.ts`.
- `scripts/share.sh` reads the password only from `MUSE_SHARE_PASSWORD` and unsets it before anything else runs; it must never become an argument. The unlocked page is written over the lock page, so the lock page may not have a CSP of its own. `tests/share.test.ts` runs it against a fake `vercel`.
- An installed skill is only the `do-muse` folder (GAP and `~/.agents/skills` copy nothing else). Run-time code may read no file outside it: `shipped-files.ts` is a Bun macro that puts the stylesheets, `DESIGN.md`, the recipes and the part guides into `runtime.mjs`, and `shipped()` returns them. Bun runs no macros inside `node_modules`, so only the bundle works there. `tests/agent-packaging.test.ts` runs a copy of the folder alone.
- A saved answer or tick keeps the words it was given to (`asked` in `decisions:`). `savedAnswer` and `isChecked` in `review-context.tsx` are the only places that decide whether it still counts; one without `asked` never does. The page sends the words with every answer and `muse record` takes a `ref` with a mark of them, so a stale page or card cannot answer another question.
- The server proves that it knows the key from `server.json` before a command sends it (`/control/hello`), and a server of another plugin version is refused by name.
- `show-view.ts` builds the card for Empryo's `show` tool. Text from the document goes through `plain` or `literal`, because `{{ }}` is a formula there and Markdown is drawn. `document-review.ts` sets `status:` in the frontmatter when a review is sent or approved, in the same save, so `approvalDigest` covers it; it changes only `draft`, `review` and `approved`. Rules for the host: `configs/empryo/AGENTS.md`.
- `layout-audit.ts` is the layout part of `muse check`. It starts the installed Chrome over its debugging socket, so the plugin needs no browser library; `MUSE_CHROME` picks another browser. `inspectPage` is sent to the page as text and may use nothing outside itself. No Chrome gives exit code 2 and `"layout": "not checked"`, never a pass.
- `live-chat.ts` holds the chat: messages live in the host's memory only and reach the agent as `chat.message` events in the same sequence as feedback. The page drops messages it already shows by number. Covered by `tests/live-chat.browser.test.ts`.
- `delivery.ts` holds the states of sent feedback: `waiting`, `taken` (a wait returned it), and `done`, `stopped`, `failed` (`muse report`). A page lives over many rounds and ends with approval; the host keeps the sends in memory only. Covered by `tests/delivery.test.ts`.
- `agent-commands.ts` is `muse reply` and `muse resolve`, through the same `saveFeedback` as the page.
- `mcp.ts` is `muse mcp`: JSON-RPC lines on standard input and output, with no SDK. Tools call the same functions as the commands. Nothing else may write to standard output there. Covered by `tests/mcp.test.ts`.
- `live-file.ts` watches the document's folder (editors save by renaming) and `muse open` streams each new version at `<capability URL>/events`. `document-client.ts` then swaps only the changed top-level blocks, compared with the HTML the server sent, so unsent text, focus and scroll position stay. New scripts or styles force a reload that restores them. A script that sets up blocks must also run on the `muse:updated` event. `tests/live-update.browser.test.ts` covers this.
- `walkthrough.ts` holds the rules for `kind: walkthrough` pages. `muse check` runs them; `open` and `render` do not, so an old walkthrough stays readable after its files moved.
- `anchoring.ts` holds comments on text that is built from data (cells of data tables, diagram parts, step titles, lines of `Code` and `Diff`). The comment is an RFM document comment; `muse.<id>.target` stores block, row, column or node, and the quote. Each render looks the target up again: `exact`, `moved` (one part changed and a single place fits) or `orphaned` (Unplaced list). Never guess between two places. `LEAF` and `NOT_TEXT` exist in both `anchoring.ts` and `document-client.ts` and must match. Covered by `tests/anchoring.test.ts`.
- `passage.ts` finds the source of a selected passage. The page sends a `Place`: the text of its paragraph, heading or cell, which one of the equal blocks, and offsets. The range grows until it cuts through no formatting, escape or entity. A mark around formatting renders between tokens in `review-render.ts`. Covered by `tests/passage.test.ts` and `tests/comment-popover.browser.test.ts`.
- `handoff.ts` formats and parses the handoff. `render-page.ts` collects what it holds from `Steps`, `DecisionMatrix`, `Checklist` and `RiskRegister` while the page renders.

`Ask`, `Checklist` and `Approve` share `review-context.tsx`. `muse open` saves answers and ticks under the `answers:` and `checklist:` endmatter keys through `review-data.ts`. RFM ignores endmatter without comments, so every RFM edit goes through `editWithoutMuseData`, or a file ends up with two endmatter blocks. `tests/review-parts.test.ts` covers this. Run `tests/poncho-default.test.ts` when changing retired parts or parse-error exports.

## Document registry

Mermaid uses beautiful-mermaid at build time, emits isolated SVG images in both palettes and exposes the original source even on parse failure. beautiful-mermaid 1.1.3 rejects `;` statement separators and reads `A-->B` as a node named `A--`, so `Mermaid/render.tsx` splits top-level `;` and spaces arrows in flowcharts first. Expanded diagrams trap focus and Escape returns it to Expand; the client binds only `[data-muse-diagram-root]`. Keep the script hash in the document CSP and test both exports with scripts disabled.

`plugins/Muse/components/` owns the Poncho MDX wrappers. Run `vp run registry:gen` after schema or example edits (it also updates the component index in `references/mdx-components.md`) and `vp run registry:check` before shipping. Chart renders its own figure and data table. Timeline accepts only Event children with valid ISO calendar dates or months. Verify with `vp run test tests/component-registry.test.ts tests/chart-timeline.test.ts`.

## Component-library fixture

The fixture for every part is the generated `showcase.generated.mdx`, checked by `tests/component-registry.test.ts`. It is also the component explorer: `scripts/component-explorer.ts` serves a temporary copy through `muse open` (port 7375) because a review writes into the file it opens, and `explorer-client.ts` adds search, filters and Copy MDX to any page with `data-muse-explorer`. `vp run component-explorer:test-browser` checks both. When a part is added, renamed or removed, follow "Document registry" above and add a removed name to `components/retired.ts`.

## Design rules

Muse output consumes the resolved `DESIGN.md`: project cwd, then `~/.agents/DESIGN.md`, then the shipped `plugins/Muse/DESIGN.md`. The resolved `colors.primary` maps onto the consumed `--accent` token (and `--primary`) in both themes. Do not auto-create `~/.agents/DESIGN.md` or copy it into user projects.

Avoid:

- React in the browser or Agent Native.
- Gradient text and decorative color washes.
- Emoji section headers.
- Neon cyan/magenta dashboards.
- Generic identical card grids.
- Decorative grid/stripe backgrounds unless the surface is a real canvas or blueprint.
- Mermaid diagrams without zoom, pan, and expand controls.
- Terracotta / Bricolage Grotesque / Fragment Mono / Tanker.
- SKILL.md aesthetic lottery or baked slide presets.

Prefer:

- Poncho light and dark from `plugins/Muse/design/patterns/tokens.css`,
- Inter Tight for words and JetBrains Mono for data,
- strong hierarchy and compact reference sections,
- semantic HTML tables for comparison/data content,
- vanilla browser APIs before dependencies,
- system light and dark themes with a manual toggle.

## Mermaid notes

Mermaid does not accept CSS `oklch(...)` values in `themeVariables`. The page CSS can use OKLCH, but Mermaid configuration must use supported formats such as hex.

`Mermaid` parts are drawn at build time by beautiful-mermaid, so pages carry no Mermaid runtime. `interactive-plan/assets/mermaid.min.js` is for slide decks. It is copied from the pinned `mermaid` dependency by `vp run mermaid:vendor` (MIT, notice in `assets/notices/`). Changing the version means updating `package.json`, `MERMAID_VERSION` and `MERMAID_SHA256` in `assets.ts`, then re-running the vendor script; `vp run mermaid:vendor:check` (part of `vp run check`) fails on drift. `tests/offline-mermaid.browser.ts` renders a diagram with the network blocked.

## Verification expectations

`vp run check` is the local and CI proof command: unit tests, the component-explorer browser contract, and the interactive-plan build. GitHub Actions runs it from `.github/workflows/check.yml`. Pin `agent-browser@0.31.1` (see `config.testedAgentBrowserVersion`); the browser contract looks for `node_modules/.bin/agent-browser` first. `bun test` runs with `--max-concurrency 1` so `fs` spies cannot leak across concurrent tests.

Before yielding after behavior or UI changes:

1. Run the focused test suite:

   ```bash
   vp run test
   ```

2. Rebuild the committed installed-plugin runtime bundle:

   ```bash
   vp run visual-plan:build
   ```

3. For UI-visible changes, open the page and look at it in both themes, at 375 and 1280 px:

   ```bash
   vp run component-explorer:serve
   vp run visual-plan:serve tests/fixtures/interactive-plans/minimal-plan
   ```

## Known limits (phase 2)

- In `.md` input, `<Card>MARK</Card>` is inline HTML inside a paragraph and lifts normally. A mark inside a real HTML block (a line that starts a block-level tag such as `<div>`) is HTML content, not prose: in `.md` input the lift refuses loudly with "inside an HTML block", found from the HTML ranges of the original source (so a mark on its own line inside `<div>` or `<Card>` gets the same message). In `.mdx` input HTML is JSX and follows the JSX rules. The earlier "did not settle" error came from the settle loop absorbing marks next to inline HTML as if it were a block; only block HTML absorbs now.

- ADV-04: a literal `<MuseRev` + mark + `iew1 n="0" />` inside a quoted tilde fence makes restore throw (loud).
- ADV-06: `{++i} and {j++}` in prose is read as one addition (restores byte for byte; not valid RFM).
- ADV-07: thousands of standalone highlights lift in quadratic time; indexed marks are linear.
- ADV-08: bare `@mdx-js/mdx` cannot compile frontmatter containing `{`; phase 3 splits frontmatter off before compile.
- Overwrite window: Muse compares the file right before its rename and holds a lock against other Muse writers. An editor that ignores the lock and writes between the two is overwritten. The file system has no compare-and-rename.

## Documentation expectations

Human docs live in `README.md`. Keep the README visual and outcome-first.

Agent docs live here. Keep this file operational: commands, contracts, invariants, and verification only. Host-native invocation syntax lives only in `plugins/Muse/skills/do-muse/references/invocation.md`.

## DOX framework

DOX makes `AGENTS.md` files binding work contracts for their subtrees. The procedural how-to
(Read Before Editing, Update After Editing, Hierarchy, Child Doc Shape, Style, Closeout)
lives in **[docs/dox.md](docs/dox.md)**. Read it before editing any file in this repository.

### Core Contract

- `AGENTS.md` files are binding work contracts for their subtrees.
- Work products, source materials, instructions, records, assets, and durable docs must stay understandable from the nearest applicable `AGENTS.md` plus every parent `AGENTS.md` above it.
- No child doc may weaken DOX; the closer doc controls local detail, while parent docs control repository-wide rules.
- When the user requests a durable behavior change, record it here or in the nearest owning child `AGENTS.md`.

### Child DOX Index

- [`configs/openclaw/AGENTS.md`](configs/openclaw/AGENTS.md) owns OpenClaw's lightweight rules guidance and its use of the canonical `do-muse` skill and command templates.
- [`configs/codex/AGENTS.md`](configs/codex/AGENTS.md) owns Codex installation, discovery, invocation, and browser constraints for `do-muse`.
- [`configs/pi/AGENTS.md`](configs/pi/AGENTS.md) owns Pi package installation, prompt invocation, legacy-copy compatibility, and optional sharing dependencies.
- [`plugins/Muse/vendor/rfm/AGENTS.md`](plugins/Muse/vendor/rfm/AGENTS.md) owns the vendored RFM 0.2 format core, its licence and its local-change rules.
- [`configs/empryo/AGENTS.md`](configs/empryo/AGENTS.md) owns Empryo installation through GAP, discovery from `~/.agents/skills`, and the split between generated pages and Empryo's native `show` tool.

Add another child contract when a folder becomes a durable boundary with local rules that do not belong in this repository-wide guide.

## Maintaining this file

Keep this file for knowledge useful to almost every future agent session in this project.
Do not repeat what the codebase already shows; point to the authoritative file or command instead.
Prefer rewriting or pruning existing entries over appending new ones.
When updating this file, preserve this bar for all agents and keep entries concise.
