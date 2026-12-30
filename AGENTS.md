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
plugins/Muse/skills/do-muse/templates/            HTML templates
plugins/Muse/skills/do-muse/tools/interactive-plan/ renderer, server, state, handoff
tests/fixtures/interactive-plans/               reproducible MDX review fixtures
```

## Interactive-plan contracts

The interactive renderer reads a folder shaped like this:

```text
plan.mdx
canvas.mdx                 optional
visual-explainer.json      optional manifest
dist/index.html            generated interactive page
dist/static-export.html    generated static export
plan-state.json            generated local state
agent-handoff.*            generated after approval
```

`review-layer.ts` lifts CriticMarkup marks, `{#id}` and attribute metadata, and the YAML endmatter out of MDX before it compiles (marks in code spans and fences are ignored) and `restoreReviewLayer` puts them back byte for byte and throws if a placeholder is missing or duplicated. Marks are found by RFM's own review index plus standalone highlights, then settled against the parse tree: the marks are removed from the text, the result is parsed (`remark-mdx` for `.mdx`, plain `remark-parse` for `.md`), the protected ranges (code, HTML, JSX tags, `{...}` expressions, ESM, frontmatter) are mapped back to the original offsets, and the scan repeats until the set of marks stops changing. A document that is not valid MDX once its marks are removed makes `liftReviewLayer` throw for `.mdx` input; `.md` input never throws for that reason. Frontmatter counts only at the file start (after an optional BOM), when its first line is not blank and it parses as a YAML mapping. A standalone `{==..==}` highlight is lifted on its own; a highlight pairs only with an immediately following comment. A mark right after an odd run of backslashes takes the backslash into its span. Marks inside image alt text, image/definition references or link destinations and titles are removed from the string field (it keeps the original text) and a review anchor component follows the node (a definition gets it as a separate block that keeps its list or quote prefix); restore needs the original lifted source (a snapshot is kept, so editing `lifted.source` makes restore throw). Marks inside tilde-fenced code in a blockquote are lifted exactly where RFM's index lifts them: the code text stays clean and a block anchor follows the code block (RFM's index itself does not index backtick fences in blockquotes, so Muse leaves those marks literal). Two differences from RFM are intentional and kept as `rfmMissesLive` regression tests: a mark after a code block inside a list item, and a mark between separate code expressions (`{"`"} Text MARK {"`"}`) are lifted although RFM's index misses them. After lifting, `verify` re-parses the mark-free baseline and the lifted source in the same mode and compares block types, headings, lists, quotes, code, link/image fields, resolved references, ESM and frontmatter, with review components removed; on any difference `liftReviewLayer` throws "review mark <id> at line <n> can't be placed safely here" instead of returning a changed document. Restore requires the private snapshot made by `liftReviewLayer`, so clones and edited sources are rejected. Replies Roughdraft 0.1.10 must show are written inline (`{>>text<<}{id="c3" re="c1" by="AI" at="..."}` right after the parent mark, no endmatter entry because a second `c3` would be a duplicate id) by `review-write.ts` `appendMuseReply`; reply bodies kept only in the endmatter are valid RFM but Roughdraft does not display them. Review marks are never passed to the MDX compiler directly. `tests/roughdraft-compat.browser.ts` opens a Muse-written golden file in the pinned `roughdraft` package (headless) and runs in `vp run check`.

`renderPlanFolder` selects the same default for render and serve, without a flag. Plain Markdown and registered MDX documents use `render-page.ts`. Only render trusted MDX: it executes at build time, and its relative imports resolve from the document file. Folders with compatibility blocks, a canvas or a review manifest keep the plan loader, review bridge and `design/review.css`. Both surfaces use Poncho. Keep `plugins/Muse/design/DESIGN.md` and the shipped fallback in sync; do not edit the copied patterns.

`review-render.ts` prepares private text anchors before routing, strict loading and document compilation. Keep original text in ParsedPlanSource.raw and blocks for handoffs. Only reviewBlocks may contain private anchors. Checklist and question marks belong on labels, never keys or policies. Resolve anchors only after rendering, independently for plan and canvas. Threads, replies and resolves use only lifted marks and endmatter comments, never marks inside protected literals. Both exports must retain thread links without registering author-facing review components. Verify with vp run test tests/poncho-review.test.ts.

The copied Poncho patterns include the local inline-code contrast patch recorded in `plugins/Muse/design/poncho-source.json`. Keep `--ink` on `--soft` until the upstream commit replaces that patch.

Core source files:

- `shared.ts` defines the supported MDX component names.
- `schema.ts` defines manifest, state, comments, and handoff types.
- `design.ts` resolves DESIGN.md (project, `~/.agents/DESIGN.md`, shipped default) and parses hex color tokens for the renderer.
- `mdx-loader.ts` parses frontmatter and component blocks. Parsing is strict: one MDX parse per file, no fallback. Any parse or component-scan failure is a positioned `PlanParseError`; `render.ts` then overwrites both exports with a control-free error page and review state refuses to load. Raw part bodies that are not MDX go in a fenced code block inside the part; the loader drops the fence lines. Components inside HTML elements or four-space-indented lines are live (MDX semantics), so examples belong in fences. Rules and fixes: `references/mdx-components.md` "Parsing is strict MDX".
- `components.ts` renders MDX blocks to HTML.
- `client.ts` owns browser interactions: theme toggle, Mermaid rendering, zoom/pan, tabs, persistence handlers.
- `render.ts` creates `dist/index.html` and `dist/static-export.html`.
- `server.ts` serves the local review bridge.
- `runtime-entry.ts` is the source entry for the installed-plugin runtime. `plugins/Muse/muse open <path> --json` uses `open-review.ts` for one trusted document, not the plan server. Keep the capability URL off stdout, require loopback Host and matching Origin for mutations, and check source versions under the directory lock. Approve writes the handoff (`agent-handoff.*` for `plan.md` and `plan.mdx`, `<stem>.agent-handoff.*` otherwise) with the SHA-256 of the exact file bytes; Done Reviewing returns feedback, never approval, and `outcome: "changes_requested"` only when a blocking comment is open. Comment intent and "doesn't block" live under the `muse:` endmatter key, written only when they differ from the default. `tests/approval.test.ts` covers this. Verify the bundled command with `vp run test tests/open-review.browser.test.ts`.
- `runtime.mjs` is the committed Bun bundle used from cached plugin copies; `vp run visual-plan:build` must keep it synchronized and self-contained.
- `state-store.ts` persists local reviewer state.
- `handoff.ts` generates agent handoff files.

`Ask`, `Checklist` and `Approve` with a `label` are registry parts (`components/*/`, shared state in `review-context.tsx`) and work next to any document part. `muse open` saves them under the `answers:` and `checklist:` endmatter keys through `review-data.ts`. RFM ignores endmatter without comments, so every RFM edit goes through `editWithoutMuseData`, or a file ends up with two endmatter blocks. Without a `label`, `Ask` and `Approve` normalize to `QuestionForm` and `ApprovalGate` before validation; keep the source spelling for Copy MDX. `tests/review-parts.test.ts` covers the new parts and `tests/review-controls.browser.test.ts` the old server. Run `tests/poncho-loader-regressions.test.ts` when changing routing, raw blocks or parse-error exports.

## Document registry

The document route identifies PlanSummary by label and DecisionMatrix/RiskRegister/Wireframe by caption; legacy forms continue through the review bridge. Mermaid uses beautiful-mermaid at build time, emits isolated SVG images in both palettes and exposes the original source even on parse failure. beautiful-mermaid 1.1.3 rejects `;` statement separators and reads `A-->B` as a node named `A--`, so `Mermaid/render.tsx` splits top-level `;` and spaces arrows in flowcharts first. Expanded diagrams trap focus and Escape returns it to Expand; the client binds only `[data-muse-diagram-root]`. Keep the script hash in the document CSP and test both exports with scripts disabled.

`plugins/Muse/components/` owns the Poncho MDX wrappers. Run `vp run registry:gen` after schema or example edits (it also updates the component index in `references/mdx-components.md`) and `vp run registry:check` before shipping. Chart renders its own figure and data table. Timeline accepts only Event children with valid ISO calendar dates or months. Verify with `vp run test tests/component-registry.test.ts tests/chart-timeline.test.ts`.

## Component-library fixture

Two part sets exist until the old renderer is removed (plan unit U6). A registry part in `plugins/Muse/components/` follows "Document registry" above: its fixture is the generated `showcase.generated.mdx`, checked by `tests/component-registry.test.ts`. That file is also the component explorer: `scripts/component-explorer.ts` serves a temporary copy through `muse open` (port 7375) because a review writes into the file it opens, and `explorer-client.ts` adds search, filters and Copy MDX to any page with `data-muse-explorer`. `vp run component-explorer:test-browser` checks both. The list below is only for the older parts named in `shared.ts`. When adding, removing, or materially changing one of those, update:

- `plugins/Muse/skills/do-muse/tools/interactive-plan/shared.ts`
- `plugins/Muse/skills/do-muse/tools/interactive-plan/components.ts`
- `plugins/Muse/skills/do-muse/references/mdx-components.md`
- `tests/fixtures/interactive-plans/component-library-showcase/plan.mdx`
- `tests/interactive-plan.test.ts`

The component-library fixture is the visual regression anchor. It should show every supported component and a realistic use case.

## Design rules

Muse output consumes the resolved `DESIGN.md`: project cwd, then `~/.agents/DESIGN.md`, then the shipped `plugins/Muse/DESIGN.md`. The resolved `colors.primary` maps onto the consumed `--accent` token (and `--primary`) on both the document and interactive renderers, in both themes. Do not auto-create `~/.agents/DESIGN.md` or copy it into user projects.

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

The old plan view (`render.ts`) inlines Mermaid as a `<script>` only when the rendered content contains a `.mermaid-wrap` diagram; pages without one must not grow and must load no remote script. The runtime is `interactive-plan/assets/mermaid.min.js`, copied from the pinned `mermaid` dependency by `vp run mermaid:vendor` (MIT, notice in `assets/notices/`). Changing the version means updating `package.json`, `MERMAID_VERSION` and `MERMAID_SHA256` in `assets.ts`, then re-running the vendor script; `vp run mermaid:vendor:check` (part of `vp run check`) fails on drift. `tests/offline-mermaid-export.test.ts` and `tests/offline-mermaid.browser.ts` (network blocked) cover it.

The interactive client renders Mermaid from `.mermaid-source` into `.mermaid-canvas`, then applies zoom and pan transforms to the canvas. Keep the readable source fallback available for static/error cases.

## Verification expectations

`vp run check` is the local and CI proof command: unit tests, the component-explorer browser contract, and the interactive-plan build. GitHub Actions runs it from `.github/workflows/check.yml`. Pin `agent-browser@0.31.1` (see `config.testedAgentBrowserVersion`); the browser contract looks for `node_modules/.bin/agent-browser` first. `bun test` runs with `--max-concurrency 1` so `fs` spies in the review-state suite cannot leak across concurrent tests.

Before yielding after behavior or UI changes:

1. Run the focused test suite:

   ```bash
   vp run test
   ```

2. Run the shell build:

   ```bash
   vp run visual-plan:build
   ```

   This also rebuilds the committed installed-plugin runtime bundle.

3. For UI-visible changes, render and serve the component-library fixture, then inspect in a browser:

   ```bash
   vp run visual-plan:render tests/fixtures/interactive-plans/component-library-showcase
   vp run visual-plan:serve tests/fixtures/interactive-plans/component-library-showcase 7375
   ```

4. Verify at least:

   - page opens,
   - theme toggle changes `document.documentElement.dataset.theme`,
   - Mermaid renders at least one SVG,
   - zoom controls mutate `.mermaid-canvas.style.transform`,
   - review controls remain visible and usable.

## Known limits (phase 2)

- In `.md` input, `<Card>MARK</Card>` is inline HTML inside a paragraph and lifts normally. A mark inside a real HTML block (a line that starts a block-level tag such as `<div>`) is HTML content, not prose: in `.md` input the lift refuses loudly with "inside an HTML block", found from the HTML ranges of the original source (so a mark on its own line inside `<div>` or `<Card>` gets the same message). In `.mdx` input HTML is JSX and follows the JSX rules. The earlier "did not settle" error came from the settle loop absorbing marks next to inline HTML as if it were a block; only block HTML absorbs now.

- ADV-04: a literal `<MuseRev` + mark + `iew1 n="0" />` inside a quoted tilde fence makes restore throw (loud).
- ADV-06: `{++i} and {j++}` in prose is read as one addition (restores byte for byte; not valid RFM).
- ADV-07: thousands of standalone highlights lift in quadratic time; indexed marks are linear.
- ADV-08: bare `@mdx-js/mdx` cannot compile frontmatter containing `{`; phase 3 splits frontmatter off before compile.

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
