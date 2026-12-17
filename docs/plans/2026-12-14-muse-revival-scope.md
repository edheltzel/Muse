---
title: Muse revival - scope
date: 2026-12-14
status: all Q1-Q11 decided; Q8 and Q9 implementation pending
human version: docs/plans/2026-12-14-muse-revival-scope.human.md
---

# Muse revival - scope

Research only. Nothing in the repo was changed except these two files. No commits, branches, or pushes.

## 1. Summary

Muse is a fork of Nico Bailon's `visual-explainer` (MIT). We grew it into a TypeScript MDX review engine with approval, comments, and agent handoff, then archived it on 2026-11-25 (commit `94f5e7e`) in favour of Plannotator. Plannotator is gone, so Muse comes back.

The engine works (302 of 305 tests pass), but its MDX is not MDX: a regex tag scanner, string-only props, and pipe-delimited bodies. Annotation and chat already exist, built and unmerged, on `feat/collaboration-surface`. Master still carries two security holes found in July (LAN-reachable server, stored XSS). Poncho is a landing-page system today, with no document or MDX components, so Muse needs Poncho to grow a document layer first.

The recommended path keeps the history, tags the old master, and rebuilds on a branch with real MDX (`@mdx-js/mdx`) compiled against a Poncho-skinned component registry. Every component has a typed schema. Empryo becomes the first host: `show` for inline views, a canvas morph over plan folders, and the existing session channel for chat back to the agent.

## 2. What Muse is today

### Shape

| Area | What is there | State |
| --- | --- | --- |
| `plugins/Muse/` | Plugin root for OMP, Claude Code, Codex, Pi. `plugin.json` v0.9.4 | Works; manifests hand-synced across 6 files |
| `plugins/Muse/commands/` | 9 prompt templates: `generate-web-diagram`, `generate-visual-plan`, `generate-visual-recap`, `generate-slides`, `diff-review`, `plan-review`, `project-recap`, `fact-check`, `share-page` | Prompt files only |
| `skills/do-muse/SKILL.md` | 510-line skill. Two output paths: static HTML templates, and the MDX interactive-plan engine | Long; carries the old "aesthetic lottery" history |
| `skills/do-muse/templates/` | 5 HTML templates (architecture, data-table, mermaid-flowchart, slide-deck, interactive-plan-shell) | Static path; pulls `mermaid@11`, `chart.js@4`, `animejs@3.2.2` from jsDelivr, unpinned, no SRI |
| `skills/do-muse/references/` | 10 docs, about 4,000 lines (`css-patterns.md` 1,813, `slide-patterns.md` 1,221, `libraries.md` 582) | Mostly the static path |
| `tools/interactive-plan/` | About 5,400 lines of TS: `mdx-loader.ts` 314, `components.ts` 244, `render.ts` 841 (inline CSS), `client.ts` 772, `server.ts` 348, `state-store.ts` 1,924, `plan-lock.ts` 479, `schema.ts` 536, plus a committed 1,833-line `runtime.mjs` bundle | The real product |
| `plugins/Muse/DESIGN.md` | Eldritch palette (Dusk, Cthulhu, Abyss), Space Grotesk and Barlow Condensed | To be replaced by a Poncho skin |
| `configs/` | `codex`, `cursor`, `empryo`, `openclaw`, `pi` guidance, each with a DOX `AGENTS.md` | Empryo one is newest (PR #14) |
| `tests/` | `interactive-plan.test.ts` (5,113 lines), browser tests, packaging tests, process lifecycle | 302 pass, 3 fail (below) |
| Build | Bun 1.3.14 pinned, Vite+ `vp` 0.2.2, TypeScript 7.0.2, `bun build` for `runtime.mjs` | Works; Vite+ is far behind |
| CI | `.github/workflows/check.yml` runs `vp run check` | Red since the archive commit |
| `gap-utility.toml` | Lists `do-muse` for GAP | GAP `catalog.toml` still lists `utilities.muse`; `~/.agents/skills/do-muse` is not installed now |

### Test run on 2026-12-14

`vp run test`: 302 pass, 3 fail.

- `tests/agent-packaging.test.ts:124` and `:255`: the archive commit removed the `Use do-muse to` line and the install sections from `README.md`. The tests are right; the README is out of contract.
- `interactive-plan-browser.test.ts`, "tabs in managed Chrome for Testing": needs a managed Chrome; it fails in 12 ms, so it is an environment miss, not a logic bug.

### Branches

| Branch | Ahead / behind master | What it holds |
| --- | --- | --- |
| `feat/collaboration-surface` | 18 / 14 | All 12 units of the collaboration plan: SSE + long-poll transport, anchoring engine, chat drawer, presence, annotate/explore toggle, sealed handoff, copy-as-prompt, layout-audit gate, Mermaid sketch-over. Only U1 (transport) reached master, via PR #11 |
| `salvage/gitbutler-workspace` | 3 / 2 | `docs/2026-07-24-muse-architecture-audit.md` (marked sensitive, do not push), two review diagrams, and a `@plannotator/sem-jiff` dev dependency |
| `forge-home-pilot` | 1 / 2 | Points Muse at a "Foundry" home repo (`forge/`, `docs/spec.md`) |
| `feat/interactive-mdx-visual-plans`, `feat/visual-explainer-theme-toggle`, `fix/generate-visual-recap` | 1-2 ahead, 69-96 behind | Stale; merged in other forms |
| `eh-branch-1`, `origin/cursor/do-muse-design-a440` | 0 ahead | Fully merged; safe to delete later |

## 3. Outstanding work

- **todo.txt** (via tuxedo): one task, done (`x 2026-11-20 Commit the Empryo host support ... report:641b629`). `todo.txt` itself is untracked in git.
- **regroup/2026-11-22-regroup-muse.md**: "Nothing remaining." GAP's plans rule says regroups belong in `docs/plans/regroups/` and stay out of git; this one sits at `regroup/`.
- **GitHub**: no open issues; 9 PRs, all merged (#1, #2, #8-#14).
- **CHANGELOG**: last entry 0.9.4 (2026-09-05). Nothing for PR #13 (DESIGN wire, CI) or PR #14 (Empryo host).

Unfinished features and improvements we started:

| Item | Where | State |
| --- | --- | --- |
| Live chat with the agent (CR-1..CR-4) | `feat/collaboration-surface` U4, U5, U7 | Built, polished, not merged |
| Anchored annotations to text or element (AF-1..AF-4) | U3, U6 | Built, not merged |
| Copy everything as a prompt (EH-1) | U8 | Built, not merged |
| Layout-audit gate on open (GP-1) | U9 | Built, not merged |
| Design-match nudge (GP-2) | U10 | Built, not merged |
| Portable export (GP-3) | U11 | Test only |
| Mermaid sketch-over whiteboard (WB-1) | U12 | Reduced fidelity; full editing deferred |
| Security C1: bind to loopback plus a session token | audit on salvage branch | Not fixed on master: `server.ts:212` calls `Bun.serve({ port })` with no hostname; `requireMutationRequest` (`server.ts:148`) skips the origin check when `Origin` is absent |
| Security C2: sanitize raw-body components, add a CSP | audit | Not fixed: only `schema.ts:420` checks `Wireframe` for `<script>`; `StateGallery` and event-handler attributes pass |
| Self-contained output (no CDN) | audit H2/H6 | Not fixed: `assets.ts:60` loads Mermaid 11.16.0 from jsDelivr |
| Core/adapter seam, manifest sync automation | audit H3/H5 | Not started |
| Standalone-app direction | audit sections 4-7 | Brainstorm only |
| Lavish and RoughDraft lessons | `docs/2026-07-15-eval-muse-lavish-roughdraft.md` | Folded into the collaboration plan |

## 4. Upstream

- **Original author**: Nico Bailon (`LICENSE`: "Copyright (c) 2025 Nico Bailon", MIT). Upstream repo `nicobailon/visual-explainer`, 11,745 stars, release v0.16.0 on 2026-11-24.
- **Our fork is detached**: `gh repo view edheltzel/Muse --json parent` returns `parent: null`, so GitHub does not know it is a fork. The last shared commit is `8f1d0e3` (2026-04-27, "add cross-harness package compatibility"). 35 of our 144 commits are Nico's.
- **The MIT notice must stay** in any rebuild that keeps upstream code or derived text.

What upstream did since the fork (about 7 months, v0.6.3 to v0.16.0): it rebuilt itself as a "kit" of custom HTML tags (`<ve-flow>`, `<ve-ask>`, `<ve-bars>`, `<ve-waffle>`, `<ve-stack>`) that a renderer (`kit/render.mjs`) expands from a short `<name>.src.html` source.

| Upstream change | Worth taking? | How |
| --- | --- | --- |
| Mermaid drawn at build time with Pele, in page colours, offline, with a syntax check that stops the render (v0.14.0) | **Yes, first** | Fixes our CDN problem (H2). Pele is vendored with its own licence |
| Render looks at the page in a browser and returns a contact sheet: overlap, sideways scroll, labels under 12 px, script errors (v0.14.0) | **Yes** | The same idea as our U9 gate, done at render time; fits Empryo's `browser` tool too |
| Unknown or unclosed tags stop the render and name the line (v0.13-0.16) | **Yes** | Exactly what our regex loader lacks; real MDX gives it for free |
| Figures number themselves, `#figure-id` links get the number (v0.16.0) | Yes | Small, a `Figure` component concern |
| `<ve-flow>` boxes-and-arrows laid out for the agent, no coordinates (v0.13, v0.16) | Yes | A `Flow` component with auto layout |
| Readers reply on any page: select words or click a figure, one gathered reply; `<ve-ask>` questions anywhere (v0.13.0) | Yes, as design input | Same goal as our annotation and chat; compare before building ours |
| State machines walked from code, replayed one event at a time (v0.13, v0.15) | Later | Nice, not core |
| Narrated video, PPTX export | No | Out of scope |
| MCP server (`plugins/visual-explainer/mcp/server.mjs`) exposing render and docs | Maybe | An MCP App is one way into Empryo's sandboxed `frame` (section 7) |
| Pages default to `~/.agents/diagrams/` (Unreleased) | Already ours | We moved to `~/.agents/` in April |

Nothing upstream can be merged as code: the trees no longer share structure. Take ideas, and vendor Pele if we want build-time Mermaid.

## 5. Dependencies

`bun outdated` and `bun audit` on 2026-12-14:

| Package | Current | Latest | Kind | Risk |
| --- | --- | --- | --- | --- |
| `vite-plus` | 0.2.2 | 1.10.0 | dev, toolchain | **High.** Pre-1.0 to 1.x. Pulls the 3 critical advisories (`tinypool` RCE x2, `@vitest/browser` GHSA-p63j-vcc4-9vmv) and its own high advisory GHSA-5qr3-w62x-jmwx. Its core peers on `typescript ^5 \|\| ^6`, but we pin TS 7 |
| `happy-dom` | 20.10.6 | 21.0.4 | dev | Medium. Major bump; two high advisories (code execution via import alias, SSRF) on our version |
| `puppeteer` | 25.3.0 | 26.1.0 | dev | Medium. Major bump; used by browser tests |
| `agent-browser` | 0.31.1 (pinned in `config.testedAgentBrowserVersion`) | 0.45.0 | dev | Medium. Pre-1.0, 14 minors behind; the pin is deliberate, so re-test before moving |
| `@types/bun` | 1.3.14 | 1.4.5 | dev | Low. Move with Bun |
| `parse5` | 8.0.1 | 8.1.1 | runtime | Low. Minor |
| `typescript` | 7.0.2 | 7.0.2 | dev | Current, but outside Vite+ 0.2.2's peer range |
| Bun (`packageManager`) | 1.3.14 | 1.4.5 | runtime | Low-medium. Re-run the state-store lock tests after the bump |
| Mermaid (CDN, `assets.ts:59`) | 11.16.0 | 12.4.1 | browser runtime | Medium. Major bump; replace with build-time Pele instead |
| `chart.js` (CDN in `libraries.md`) | `@4` floating | 4.6.3 | browser runtime | Medium. Unpinned, no SRI |
| `animejs` (CDN in `libraries.md`) | 3.2.2 | 5.0.1 | browser runtime | Medium. Two majors behind; API changed in v4 |

`bun audit` total: 27 advisories (3 critical, 11 high, 11 moderate, 2 low), all reached through dev dependencies. None is deprecated on npm. In a rebuild most of these leave with the old toolchain; whatever survives goes to latest on day one.

## 6. Poncho

- **Where**: GitHub `edheltzel/Poncho` (public, `master`, first commit `ce653c2` on 2026-12-13). Locally it is checked out at `~/Developer/RDMLabs/Raincoat` (folder name differs from the repo name). Live at `poncho.edheltzel.codes`, with `llms.txt`, `PROMPT.md`, and a downloadable `poncho.zip`.
- **What it is**: a design system for **project websites**. `patterns/tokens.css` (the only file a project re-skins: paper and ink, `--accent`, `--font-words`, `--font-data`, spacing, motion, light and dark), `patterns/patterns.css` (shared layout and component classes, never edited per project), `patterns/tailwind.css` (Tailwind v4 adapter), `react/patterns.tsx` and `astro/*.astro` (`SiteHeader`, `Hero`, `Section`, `Cells`, `Closing`, `SiteFooter`, `ThemeScript`), and `react/iso.tsx` (isometric drawing kit). `DESIGN.md` sections 1-8 are shared; section 9 is the project skin.
- **Adopters**: Mail Clerk and DoSkills (`DoSkills/design/patterns`).
- **How it does components**: plain CSS classes first, with thin React and Astro wrappers that only emit markup. No client code. **No MDX, no document components, no review controls.**

What Muse needs from Poncho:

1. A Muse skin in `DESIGN.md` section 9 and `tokens.css`, replacing the Eldritch `plugins/Muse/DESIGN.md`. The "no Eldritch" choice is Ed's (question Q3).
2. A **document layer** in Poncho itself, because Poncho's own rule is that shared patterns change there first: prose, callout, figure and caption, code block, data table, stat tiles, tabs, steps, file tree, diff. These are general enough for any Poncho site's docs pages, so they belong upstream in Poncho, not only in Muse.
3. One contract for "component as data": a name, a typed props schema, a render to HTML that uses Poncho classes. React wrappers already exist in Poncho, so the rebuild can author components as server-rendered TSX against Poncho classes.
4. The Tailwind v4 adapter is what makes the same components work inside Empryo `show` views, which are React 19 + Tailwind v4.

## 7. MDX: what went wrong and what to build

### How it was meant to work

The July plan (`docs/plans/2026-07-01-001-feat-interactive-mdx-visual-plans-plan.md`, KTD2, KTD3, KTD6) said: MDX is the canonical source, HTML is an artifact, components are the authoring API, and the runtime is "a lightweight non-React MDX runtime." In practice no MDX library was used.

### What is wrong with the structure

1. **It is not MDX.** `mdx-loader.ts` scans for `<Name ...>` tags with regexes and `findUnquotedTagEnd`. No AST, no JSX, no expressions, no imports, no markdown between components except a regex "markdownish" (`components.ts:20`).
2. **Props are strings.** `parseAttrs` strips `{...}` braces and guesses number or boolean. Arrays and objects cannot be passed.
3. **Bodies are stringly-typed tables.** `DecisionMatrix`, `RiskRegister`, `StatusDashboard`, `ApiSurface`, `DataModel` parse lines split on `|` (`shared.ts:139`); `Tabs` and `DiffTabs` split on `---` (`shared.ts:143`). A pipe inside content silently shifts columns. The audit called this "silent data-loss."
4. **No nesting.** A component cannot contain another. `Tabs` holds raw text, not components, so you cannot put a diagram in a tab.
5. **Components are page-section monoliths, not building blocks.** `RiskRegister` and `DecisionMatrix` are the same three-column table with fixed headers. There are 22 named components and almost no primitives.
6. **Adding one component touches 5 files** (`shared.ts`, `components.ts`, `references/mdx-components.md`, the showcase fixture, the test file), by hand. Names, metadata, raw-body flags, and renderer-owned IDs live in separate tables.
7. **Two architectures.** Static commands use HTML templates and CDN scripts; plans use the engine. They share no components.
8. **Styling is a 650-line string** inside `render.ts`, not a design system.

### Proposed approach

- Compile with `@mdx-js/mdx` 3.1.1 (current). It gives a real AST, JSX props with arrays and objects, nesting, markdown between components, and errors with line numbers.
- Render to static HTML on the server. JSX runtime choice is Q2: React server rendering (matches Poncho's React wrappers and Empryo `show`), or a tiny HTML-string JSX runtime (keeps the "no React" rule). Either way **no client framework ships**; interactivity is small vanilla custom elements, like upstream's kit.
- One folder per component: `schema.ts` (typed props, validated at compile), `render.tsx`, `example.mdx`, `README.md`. A generated registry replaces the five hand-synced lists. The component explorer, docs, and tests read the registry.
- Annotation is not a component. Every rendered block gets a stable `data-muse-id` from its position and content, and the review layer anchors to it (KTD-4 from the collaboration plan: block id plus quote plus offset, with `exact` / `moved` / `orphaned` drift).

### Proposed repeatable set

Primitives first; page-type composites are just MDX recipes made of primitives.

| Family | Components | Notes |
| --- | --- | --- |
| Layout | `Section`, `Columns`, `Tabs` > `Tab`, `Details` | Any child allowed |
| Text | markdown, `Callout tone`, `Badge`, `KeyValue` | Markdown is native MDX |
| Data | `Table rows={[...]} columns={[...]}`, `Stats` > `Stat`, `Progress` | Replaces `StatusDashboard`, `DecisionMatrix`, `RiskRegister`, `ApiSurface`, `DataModel` |
| Sequence | `Steps` > `Step`, `Timeline` > `Event` | Replaces `ImplementationTimeline` |
| Code | `Code file lang highlight`, `Diff`, `FileTree` (nested children) | Replaces `AnnotatedCode`, `DiffTabs`, `FileMap`, `FileTree` |
| Figures | `Figure caption` (self-numbering), `Mermaid` (build time), `Flow nodes edges` (auto layout), `Compare` > `Option` | Replaces `ArchitectureDiagram`, `BeforeAfter`, `StateGallery` |
| Product UI | `Wireframe` (sanitized, allowlist) | The only raw-HTML component, and it is sanitized |
| Review | `Ask` > `Choice`, `Checklist` > `Item`, `Approve` | Write to review state, never to the `.mdx` |

## 8. Empryo

Sources read: `https://empryo.com/docs/tools/interactive-answers.md`, `tools/morphs.md` (canvas, files, views, intents, frames), `surfaces/desktop.md`, `tools/browser.md`, `~/.empryo/skills/empryo/SKILL.md`, and Muse's `configs/empryo/AGENTS.md`. The local Empryo checkout's `mintlify-docs` has no morphs or `show` pages, so the live docs were used.

| Empryo feature | Fit for Muse |
| --- | --- |
| `show` blocks (stats, chart, callout, choices, buttons) | Quick inline summaries of a plan: status, risks, "approve / revise" choices. Choices send the pick as the user's next message: chat back to the session for free |
| `show` tsx views (React 19, Tailwind v4, sandboxed, no network) | A Muse plan rendered as a live view in the chat or the canvas. `send(prompt)` posts to the chat; `ask()` gets a quick model answer inside the view; view state persists and "your next message tells the agent what you changed." This is annotation plus chat back to the active session without a server |
| Canvas (`place: "canvas"`) | Full-window review of one plan, or a board of plans |
| Morph with a `files://` pulse | A board over `.agents/muse/*/plan.mdx`: frontmatter becomes card fields, dragging a card writes `status:` back into the file. Desks open a tab per plan |
| Morph intents (`run`, `prompt`/`send`, `state`) | "Apply these comments" or "Revise this section" buttons that start an agent run with the gathered feedback |
| Morph `view` blocks with `host` | Can read the tab and write to the composer (`host.composer.appendText`) and subscribe to engine events. Runs in the app, not sandboxed, and needs approval per change. Strong but heavy for a plugin |
| Morph `frame` with an MCP App (`ui://server/app`) | Sandboxed iframe for a full renderer. A Muse MCP server could serve the same review page here and in other MCP hosts |
| Desktop browser panel | Opens the local Muse review server (`localhost` only by default), and the agent can check it with snapshots and audits |

How annotation and chat could work in Empryo:

1. Agent writes `plan.mdx`; Muse compiles it to static HTML **and** to a block list (ids, types, props).
2. Inline: the agent calls `show` with a tsx view built from the block list, using the same Poncho classes via Tailwind. The reader selects text or clicks a block; the view keeps notes in view state; one "Send to agent" button calls `send()` with the gathered, anchored feedback. Approval is a `choices` block or a view button.
3. Durable: a canvas morph lists plan folders from `files://`; each card's intent runs "apply feedback" on its plan; approval writes `status: approved` into frontmatter and Muse writes `agent-handoff.*`.
4. Outside Empryo: the same review page served by Muse's local server, with the collaboration-surface transport (SSE plus long-poll) as the chat channel, and copy-as-prompt as the fallback.

Open risk: `show` views are per message and cannot read files, so the agent must inline the block data. Large plans may need the canvas morph or the browser path.

## 9. DoSkills

- DoSkills (`~/Developer/Atlas/DoSkills`) holds skills only: `skills/global/content/` (`anatomy`, `do-art`, `do-illo`, `do-recipe-diagrams`, `do-show-me`) and `skills/project/design/` (`do-diagram-design`, `do-make-font`, `do-make-logo`, `do-make-motion`), plus frontend skills (`do-design-system`, `do-build-design-system`, ...). It already adopts Poncho under `design/patterns`.
- `do-muse` today lives only in this repo (`plugins/Muse/skills/do-muse`) and reaches Empryo through GAP (`gap-utility.toml`; GAP `catalog.toml` lists `utilities.muse`). It is not installed right now.
- `do-show-me` (`SKILL.md:118`) and the DoSkills README (`README.md:125-139`) still route review to Plannotator. A `drop-plannotator` worktree exists in DoSkills and GAP.
- DoSkills has an open skill-layout cleanup (todo `layout-0` to `layout-9`, all `@waiting plan review`).

Fit: Muse has a runtime (compiler, server, state). DoSkills is prose skills. Recommendation: keep the runtime and component registry in this repo; put a thin `do-muse` skill in `DoSkills/skills/global/content/` next to `do-show-me` and `do-diagram-design`, which calls the installed Muse runtime. Point the Plannotator references in `do-show-me` and the loop skills at `do-muse` instead. Wait for the layout cleanup to land first so the new skill uses the new folder rules.

## 10. Blockers to clear first

1. **Security on the public master.** C1 (server listens on all interfaces, originless mutations accepted) and C2 (stored XSS through `StateGallery` and event handlers) are live on `edheltzel/Muse` master. Either fix them on the old line or make sure the archived code is clearly not for use until the rebuild replaces it. Do not push the salvage branch audit.
2. **Red CI.** Two packaging tests fail because of the archive README. The rebuild replaces README and tests; until then CI stays red.
3. **Decide the JSX runtime** (Q2). It decides whether "No React" in `AGENTS.md` stays.
4. **Poncho document layer.** Muse components need Poncho classes that do not exist yet.
5. **Toolchain.** Vite+ 0.2.2 carries the critical advisories and a TypeScript peer mismatch. Start the rebuild on current Vite+ 1.x (or drop it, Q6) and Bun 1.4.5.
6. **GitHub fork link.** The repo has no parent. If Ed wants upstream visible, GitHub support can reattach it; otherwise credit stays in README and LICENSE.

## 11. Fresh-master approach

Recommended: **keep one history, rebuild on a branch, merge normally. No orphan branch, no force push.**

1. Tag the current master: `archive/v0.9.4` at `94f5e7e`, and push the tag (needs Ed's go).
2. Keep `feat/collaboration-surface` as a branch (and tag it `archive/collaboration-surface`) because it is the best reference for annotation and chat.
3. Create `rebuild` from master. First commit removes the old tree except the kept files. Build there. Merge to master when phase 2 passes. Old code stays reachable through the tag and `git log`.
4. Alternative if Ed wants a clean `git log`: an orphan `master` plus the tags above. It costs a force push and breaks old PR and commit links on GitHub.

| Keep | Drop |
| --- | --- |
| `LICENSE` (Nico Bailon notice) | `templates/*.html` and the static CDN path |
| Plugin manifests, `invocation.md`, `gap-utility.toml`, `configs/empryo`, the packaging tests (manifests generated from one source) | `references/css-patterns.md`, `slide-patterns.md`, `libraries.md` |
| `schema.ts` ideas: approval digest, handoff shape | Regex `mdx-loader.ts`, pipe and `---` body parsing |
| Collaboration-surface work as reference: anchoring (KTD-4), transport (KTD-1), copy-as-prompt | Inline CSS in `render.ts`, Eldritch `DESIGN.md` |
| The showcase fixture's scenarios, rewritten in the new components | `share.sh` Vercel deploy (Q7), Plannotator rules in CHANGELOG 0.9.4 |
| DOX `AGENTS.md` tree and `docs/dox.md` | `state-store.ts` 1,924-line custom store, rewritten smaller once state shrinks |
| Command names users know (`generate-visual-plan`, `diff-review`, `project-recap`) | Cursor and OpenClaw configs unless Ed still uses them (Q8) |

## 12. Phased plan

| Phase | Goal | Milestone (done when) |
| --- | --- | --- |
| 0. Clear the ground | Tag archive, decide Q1-Q8, fix or fence C1/C2 on the old line | Tags pushed; decisions recorded in this doc |
| 1. Poncho document layer | Add document components and a Muse skin to Poncho | Poncho reference page shows Section, Callout, Figure, Table, Stats, Tabs, Steps, Code, Diff, FileTree in light and dark |
| 2. MDX core | `rebuild` branch: `@mdx-js/mdx` compile, component registry, schemas, static HTML output, build-time Mermaid (Pele), sanitized `Wireframe`, CSP | Every component renders from an example `.mdx`; bad props and unknown tags fail with a line number; output works offline; explorer generated from the registry |
| 3. Commands on the core | Rewrite `generate-visual-plan`, `generate-visual-recap`, `diff-review`, `plan-review`, `project-recap`, `generate-web-diagram` as MDX recipes | Each command produces a page built only from registry components; skill file under 200 lines |
| 4. Review layer | Approval, questions, checklist, handoff; local server bound to 127.0.0.1 with a session token | Approve from the page writes `agent-handoff.*`; a LAN request is refused; tests cover both |
| 5. Annotation and chat | Port anchoring, chat drawer, presence, copy-as-prompt from `feat/collaboration-surface` onto the new blocks | Select text, comment, agent replies in page, applied change re-anchors as `moved` |
| 6. Empryo | `show` view renderer from the block list, canvas morph over plan folders, intents for "apply feedback", optional MCP App frame | In Empryo, a plan opens inline and on the canvas; "Send to agent" lands in the active chat; approval updates the board |
| 7. DoSkills and GAP | Thin `do-muse` in `DoSkills/skills/global/content`, swap Plannotator references, GAP utility install | `gap sync` installs it; `do-show-me` and the loop skills route review to Muse |

Phases 1 and 2 can overlap once the first Poncho classes exist. Phase 6 can start right after phase 2 for the read-only `show` view.

## 13. Risks

| Risk | Effect | Mitigation |
| --- | --- | --- |
| Rebuild stalls half way, like the July plans | Two half products | Phase 2 milestone is small and shippable on its own; old line stays tagged |
| React decision splits the stack | Muse and Empryo views drift | Render both from the same registry and Poncho classes; test one example in both |
| Poncho grows document components that only Muse uses | Poncho bloat | Only add components a docs page also needs; Muse-only review controls stay in Muse |
| `show` views cannot read files | Large plans do not fit inline | Use the canvas morph or the browser path above a size limit |
| Morph views run unsandboxed and need approval on every change | Friction for users | Prefer `show` and `files://` boards; keep `view` blocks optional |
| Upstream keeps moving fast | Ideas we copy go stale | Re-check upstream CHANGELOG at each phase start |
| Annotation anchors break when the agent rewrites MDX | Lost feedback | KTD-4 drift states; never delete, only downgrade |
| C1/C2 remain public while the rebuild runs | Someone uses the old code | README already says archived; fix or add a security note in phase 0 |

## 14. Questions asked and decisions

1. **Q1 History**: tag plus rebuild branch merged normally (recommended), or an orphan `master` with a force push?
2. **Q2 JSX runtime**: allow React for server rendering (matches Poncho wrappers and Empryo `show`, still no client React), or keep "No React" with a small HTML JSX runtime?
3. **Q3 Look**: drop the Eldritch palette and Space Grotesk / Barlow Condensed for a Poncho skin, or make Eldritch the Muse skin inside Poncho?
4. **Q4 Poncho scope**: may Poncho grow a document layer (Section, Callout, Figure, Table, Code, ...) for all adopters, or should Muse keep its own document components on Poncho tokens only?
5. **Q5 Hosts**: is Empryo the only first-class host for the rebuild, or must Claude Code, Codex, Pi, and OMP keep working from day one?
6. **Q6 Toolchain**: keep Vite+ (`vp`) on 1.x, or plain Bun build and test?
7. **Q7 Commands**: which of the 9 commands survive? Slides, `fact-check`, and `share-page` (Vercel) are candidates to drop.
8. **Q8 Configs**: still use Cursor and OpenClaw?
9. **Q9 Upstream**: vendor Pele for build-time Mermaid, and re-link the GitHub fork to `nicobailon/visual-explainer`?
10. **Q10 Old security holes**: patch C1/C2 on the archived line now, or leave it archived with a warning until the rebuild ships?
11. **Q11 DoSkills timing**: wait for the DoSkills layout cleanup before adding the thin `do-muse` there?

## Decisions (Ed, 2026-12-14; follow-up 2026-12-17)

| Q | Decision |
| --- | --- |
| Q1 History | Keep history. Tag old master as `archive/v0.9.4` (`94f5e7e`), build on a `rebuild` branch, merge normally. No force push. Tags and branches stay local until Ed approves a push. `salvage/gitbutler-workspace` is never pushed. |
| Q2 JSX runtime | React is allowed for server-side rendering only. No React in the browser. |
| Q3 Look | Plain Poncho skin. The Eldritch palette is dropped. |
| Q4 Poncho scope | Poncho gains shared document components. |
| Q5 Hosts | Claude Code, Codex, Pi, and OMP work from day one, not Empryo only. |
| Q6 Toolchain | Use Vite+ (`vp`). |
| Q7 Commands | Keep six command templates; remove `generate-slides`, `fact-check`, and `share-page`. Slide and HTML-sharing capabilities remain available through the skill. |
| Q8 Configs | Drop Cursor and OpenClaw support; approved, implementation pending. |
| Q9 Upstream | Vendor Pele for build-time Mermaid and re-link the GitHub fork to `nicobailon/visual-explainer`; approved, implementation pending. |
| Q10 Old security holes | Patch the holes on current master now (branch `fix/review-server-security`): loopback-only bind, reject missing or foreign `Origin` on mutations, close script injection in `StateGallery` and HTML event attributes. |
| Q11 DoSkills timing | Wait for the DoSkills layout cleanup before adding the thin `do-muse` skill. |

Ed answered Q6-Q9 and Q11 on 2026-12-17. The approved Q8 and Q9 actions still need implementation. `AGENTS.md` keeps "no React" until phase 2 starts; then it changes to "no React in the browser".

## 15. todo.txt section (proposed, not added)

Added to `todo.txt` on 2026-12-14 (phase 0 is `status:in-progress`): to `/Users/ed/Developer/Atlas/Muse/todo.txt` with `+muse`:

```
Muse revival P0: tag archive/v0.9.4 and archive/collaboration-surface, record answers to Q1-Q11 +muse id:muse-p0 note:docs/plans/2026-12-14-muse-revival-scope.md
Muse revival P1: Poncho document layer and Muse skin +muse id:muse-p1 dep:muse-p0
Muse revival P2: MDX core on rebuild branch (registry, schemas, Pele, CSP) +muse id:muse-p2 dep:muse-p0
Muse revival P3: commands as MDX recipes +muse id:muse-p3 dep:muse-p2
Muse revival P4: review layer with loopback bind and session token +muse id:muse-p4 dep:muse-p2
Muse revival P5: annotation and chat from feat/collaboration-surface +muse id:muse-p5 dep:muse-p4
Muse revival P6: Empryo show view, canvas morph, intents +muse id:muse-p6 dep:muse-p2
Muse revival P7: thin do-muse in DoSkills and GAP install +muse id:muse-p7 dep:muse-p3
```

The global `~/todo.txt` already routes to this list only if a `+muse @route` line exists; check with `ls @route` when adding.
