---
title: Muse revival - Roughdraft addendum
date: 2026-12-14
status: decided 2026-12-14, ready for phase planning
extends: docs/plans/2026-12-14-muse-revival-scope.md
human version: docs/plans/2026-12-14-muse-roughdraft-addendum.human.md
---

# Muse revival - Roughdraft addendum

Research only. Roughdraft was cloned to `$EMPRYO_TMP/roughdraft` (outside the repo). No Muse code changed.

## Decisions (2026-12-14)

| # | Question | Decision |
| --- | --- | --- |
| R1 | Copy strategy | **B**: take Roughdraft's format core (`packages/rfm`) and its tests; rebuild the UI on Poncho |
| R2 | Roughdraft compatibility | **Required.** Muse files must stay openable in Roughdraft itself. Keep `comments:`, `suggestions:` and RFM 0.2 rules; Muse-only data goes in extra endmatter keys RFM preserves. Compatibility tests in phase 2 |
| R3 | Editing | **Review and suggested edits only.** No direct text editing in the page |
| R4 | Approval | **Keep Approve with the sealed handoff file** (`agent-handoff.*`) alongside Done Reviewing |
| R5 | CLI | **`muse open`**, with Roughdraft's flags and JSON shapes |
| R6 | Live chat | **After** the review loop works on all four hosts (Claude Code, Codex, Pi, OMP) |
| R7 | Licence | **Do not ask upstream.** Ship the MIT licence with "Copyright (c) 2026 Nathan Baschez" next to the copied code |
| R8 | Coverage | **Any path given.** `muse open <path>` accepts any `.md` or `.mdx` file; no default watch list |

Earlier decisions (recorded in the scope doc by another lane): keep history with tags plus a `rebuild` branch; React for server rendering only; plain Poncho skin; Poncho gains shared document components; Claude Code, Codex, Pi and OMP from day one; security holes patched on master now.

## 1. Summary

Roughdraft gets the review loop right: the file on disk is the truth, feedback lives inside it as CriticMarkup plus YAML endmatter, and the agent blocks on `roughdraft open <path> --json` until the human clicks Done Reviewing. Muse should adopt that loop and its file format as-is.

Its UI does not fit Muse. It is a 10,000-line React SPA built on a Tiptap WYSIWYG editor that converts markdown to HTML and back, which cannot hold MDX components, and a React client conflicts with "React for server rendering only."

Recommendation: **vendor the format core (`@roughdraft/rfm`, 1,363 lines, one dependency) with its conformance fixtures, re-implement the CLI, event queue and MCP tools in Bun on Muse's server, and build the review UI on Poncho components as a read view with select-to-comment.** Reuse the collaboration branch for chat and anchoring. About 5-6 weeks of focused work after Poncho's document layer.

## 2. Roughdraft as it is

Source: `github.com/Lex-Inc/roughdraft` at `686919e` (2026-06-19), v0.1.10 on npm, 460 stars, 50 commits, all by Nathan Baschez. No activity for 6 months.

| Part | Path | Size | What it does |
| --- | --- | --- | --- |
| Format core | `packages/rfm/src/index.ts` | 1,363 lines, dep `yaml` | Parses and validates CriticMarkup (`{>> <<}`, `{++ ++}`, `{-- --}`, `{~~ ~> ~~}`, `{== ==}`), `{#id}` references, YAML endmatter (`comments:`, `suggestions:` keyed by id with `by`, `at`, `re`, `status`, `resolved`). Exports `validateRoughdraftMarkdown`, `extractRoughdraftReviewIndex`, `appendRoughdraftReply`, `appendRoughdraftDocumentComment`, `markRoughdraftResolved` |
| Spec | `docs/spec/roughdraft-flavored-markdown.md`, `.schema.json`, `fixtures/` | RFM 0.2 draft, RFC 2119 wording | Markers ignored inside code; unknown keys preserved; review index JSON |
| Server | `packages/server/src/index.ts` | 1,305 lines, Express 5 | Binds `127.0.0.1` and `::1`; refuses other hosts without `ROUGHDRAFT_TOKEN`. Routes: `/api/markdown-file` (GET, PUT with `expectedVersion` stale-write check), `/api/markdown-file/events` (SSE), `/api/review-index`, `/api/review-events` + `/watch`, `/api/fs/list`, `/api/file-tree`, `/api/project/open`, `/api/remote-document/*` |
| Event queue | `review-events.ts` | 237 lines | `review.completed` events with `sequence`, `summary {comments, replies, suggestions, unresolved}`, optional `overallComment`; 250 ms batch window; keeps last 100 |
| CLI | `cli.ts` | 2,831 lines | `open` (waits for Done Reviewing; `--json`, `--print-url`, `--no-watch`), `start`, `status`, `stop`, `watch --timeout`, `mcp`, `doctor [path]`, `agent-setup`, `criticmarkup`. State in `~/.roughdraft/server.json` |
| MCP | `mcp.ts` | 393 lines, hand-rolled stdio JSON-RPC | `roughdraft_get_open_documents`, `_get_review_index`, `_get_pending_feedback`, `_watch_review_events`, `_reply_to_comment`, `_mark_resolved` |
| App | `packages/app/src` | about 10,000 lines | React 19, Tiptap 3 WYSIWYG, CodeMirror 6 source mode, marked + turndown round trip, shadcn/Base UI, Tailwind, comment rail, suggesting mode, Done Reviewing with overall comment |
| Agent setup | `packages/app/public/setup.md`, `prompt.md` | | Tells any agent to install, run `roughdraft open`, and write itself persistent instructions |
| Tests | Vitest + Playwright | about 420 cases | Format fixtures, CLI, server, MCP, round trip, stale write, e2e review handoff |
| Tooling | pnpm workspace, Node, Biome, knip | | `.md` only (`index.ts:744`) |

Strengths worth keeping: the file is the record (works in git, any editor, any agent); blocking CLI is the simplest possible multi-host contract; stale-write guard; spec plus fixtures; MCP is optional, CLI is primary.

Weaknesses for Muse:

1. **Tiptap round trip** (marked to HTML, turndown back) cannot carry MDX JSX blocks or expressions. ADR 0003 only promises to preserve supported syntax.
2. **CriticMarkup braces collide with MDX.** In MDX, `{>>note<<}` and `{#c1}` are JavaScript expressions and fail to compile. The review layer must be lifted out before MDX compiles (section 4).
3. **React SPA** conflicts with the server-rendering-only decision.
4. **Single file, `.md` only.** Plans in Muse are folders.
5. **Licence file missing.** `package.json` and README say MIT, author Nathan Baschez, but the repo has no `LICENSE` and no copyright line. MIT still applies, so copying is allowed; we must carry the notice ourselves.
6. **Server hardening gaps (from reading, not tested):** no `Host` header check (DNS rebinding can reach `127.0.0.1`), `/api/fs/list` lists any directory, no origin check on writes. JSON-only bodies block simple cross-site posts, which limits the damage. Muse's own fix (loopback plus session token) should apply to anything we take.

## 3. What Muse already has

| Capability | Roughdraft | Muse master | `feat/collaboration-surface` |
| --- | --- | --- | --- |
| Feedback storage | Inside the `.md` (CriticMarkup + endmatter) | `plan-state.json`, `comments.json` beside the plan | Adds chat transcript and anchored feedback as a separate artifact (KTD-3) |
| Anchoring | Inline highlight around the text | `CommentAnchor` component only | `anchoring.ts`: block id + quote + offset, `exact` / `moved` / `orphaned` (KTD-4) |
| Suggested edits | Yes (insert, delete, replace) | No | No |
| Threads and resolve | `re:` and `status: resolved` | Comment threads in `comments.json` | Yes |
| Agent waits | `open --json` blocks until Done Reviewing | `/api/wait` | Long-poll + SSE, presence (KTD-1) |
| Live chat while open | No; one round per Done Reviewing | No | Chat drawer, agent replies in the page |
| Approval | Done Reviewing + overall comment (not a sign-off) | Approve with digest, `agent-handoff.*` | Sealed handoff |
| Questions and checklists | No | `QuestionForm`, `Checklist`, `ApprovalGate` | Yes |
| Rich components | Markdown only | 22 regex "MDX" components | Same |
| Copy as prompt, layout audit, diagram sketch | No | No | U8, U9, U12 |
| Edit the text | WYSIWYG and source | No | No |
| Multi-host | CLI + setup prompt + MCP | Plugin manifests for 4 hosts + Empryo | Same |

Muse already has more than Roughdraft on approval, live chat, structured questions and rich content. Roughdraft has the better storage model, suggested edits, a portable spec, and the simpler agent contract.

## 4. Markdown files and MDX pages together

Rule: **the source file on disk is the truth for both content and review.** Markdown (`.md`) and MDX (`.mdx`) both carry the same Roughdraft review layer. Muse renders; it never stores feedback outside the file except live chat transport.

Pipeline:

1. Read the file. Split off YAML frontmatter (document metadata) and the final YAML endmatter (review metadata) with the vendored `rfm` code.
2. Run `extractRoughdraftReviewIndex` on the body. Replace each review span with a placeholder the next step understands: in MDX, a `<Review id="c1">anchor</Review>` element; in plain markdown, the same through a remark plugin. Code spans and fences stay untouched (RFM already ignores them).
3. Compile with `@mdx-js/mdx` (or `remark` for `.md`) against the Poncho component registry. Every block gets a stable `data-muse-id`.
4. Server-render to static HTML with React (no client React). A small vanilla script adds selection, comment popover, suggestion mode, Done Reviewing, Approve, and the chat drawer.
5. Writes go back through `rfm` functions into the same file, guarded by `expectedVersion`.

Where a comment can attach:

| Target | How it is stored |
| --- | --- |
| Words in markdown prose, including prose children of a component (`<Callout>Ship after QA</Callout>`) | Inline CriticMarkup around the words |
| A whole component, or data inside props (`<Table rows={...}>`, `<Mermaid>`) | Standalone comment right after the component's closing tag, plus `block: <data-muse-id>` in endmatter. Inline markers never go inside JSX props |
| A table cell or diagram node | Same as above, plus `target:` (for example `row:2/col:risk`, `node:auth`) in endmatter. RFM preserves unknown keys, so this stays valid RFM |
| The whole document | Document comment (Roughdraft's overall handoff comment) |

Suggested edits are only offered on markdown prose. For component data the reader leaves a comment and the agent edits the props.

Example `.agents/muse/billing-retry/plan.mdx` after one review round:

```mdx
---
title: Billing retry
status: in-review
---

# Billing retry

We retry failed charges {~~three~>four~~}{#s1} times over {==five days==}{>>Is five enough for bank holidays?<<}{#c1}.

<Steps>
  <Step title="Queue">Failed charges go to `retry_queue`.</Step>
  <Step title="Notify">Email the customer after the second failure.</Step>
</Steps>

<Table
  columns={["Risk", "Impact", "Mitigation"]}
  rows={[
    ["Double charge", "High", "Idempotency key per attempt"],
    ["Card expired", "Medium", "Ask for a new card"]
  ]}
/>
{>>Add a row for SCA re-authentication.<<}{#c2}

<Ask id="window" question="Retry window">
  <Choice>5 days</Choice>
  <Choice>7 days</Choice>
</Ask>

---
comments:
  c1:
    by: ed
    at: "2026-12-14T15:02:00Z"
  c2:
    by: ed
    at: "2026-12-14T15:04:00Z"
    block: table-1
    target: rows
  c3:
    body: Seven days covers long weekends. I will change it.
    by: AI
    at: "2026-12-14T15:06:00Z"
    re: c1
suggestions:
  s1:
    by: ed
    at: "2026-12-14T15:03:00Z"
answers:
  window: 7 days
review:
  status: done-reviewing
  at: "2026-12-14T15:07:00Z"
```

Note on `answers:` and `review:`: RFM keeps unknown endmatter keys, so Muse can store question answers and approval in the same file and stay readable by Roughdraft. Approval digest and sealed handoff still go to `agent-handoff.*` beside the file, because they are derived outputs, not reviewer input.

What this drops from Muse master: `plan-state.json` and `comments.json` as the record, and most of `state-store.ts` (1,924 lines) and `plan-lock.ts`. The stale-write check replaces the lock for single-file writes.

## 5. Copy strategy

| Option | What it means | Effort | Risk |
| --- | --- | --- | --- |
| A. Fork Roughdraft as the new base | Take the pnpm workspace whole, restyle the shadcn app with Poncho, add MDX | 6-8 weeks | High. Keeps a React SPA (breaks the SSR-only decision), Tiptap cannot hold MDX so MDX files need a second view anyway, switches Muse to Node + pnpm + Express, and we inherit 10k lines of UI we then fight |
| **B. Vendor the core, rebuild the rest (pick)** | Vendor `packages/rfm` and its spec fixtures unchanged; port `review-events.ts` and the MCP tool list; re-implement the CLI on Bun with Roughdraft's command names and JSON shapes; build the review UI on Poncho SSR plus a small vanilla client; port anchoring, chat, presence and copy-as-prompt from `feat/collaboration-surface` | 5-6 weeks | Medium. CLI and UI are new code; format stays compatible through the fixtures |
| C. Re-implement from the spec | Write our own parser from RFM 0.2, no code copied | 6-7 weeks | Medium-high. Same UI work as B plus a parser; drift from Roughdraft's behaviour unless fixtures are copied anyway |

Effort assumes one builder agent with review, Poncho document layer already in place, and the MDX core from the scope doc's phase 2 running in parallel.

Why B: the format core is small, has one dependency, and has fixtures, so taking it is cheap and keeps files openable in Roughdraft itself. Everything that conflicts with Muse's decisions (React client, Tiptap, pnpm, Express) stays behind. The CLI contract is what makes multi-host work, so we copy its shape exactly.

What B keeps:

| From Roughdraft | From Muse master | From `feat/collaboration-surface` |
| --- | --- | --- |
| `rfm` parser, validator, writers, spec, fixtures (vendored under `plugins/Muse/vendor/rfm` with notice) | Plugin manifests and `invocation.md` for Claude Code, Codex, Pi, OMP; `configs/*` | `anchoring.ts` (block id + quote + offset, drift states) |
| CLI names and JSON: `open --json`, `watch`, `start`, `status`, `stop`, `doctor`, `mcp` | Approval digest and `agent-handoff.*` shape from `schema.ts` and `handoff.ts` | Chat drawer, presence, agent-reply flow (rewritten on Poncho) |
| `review.completed` event shape with `overallComment` | Loopback-plus-token server rule (C1 fix) | Long-poll `/api/wait` for live chat (Done Reviewing stays the default contract) |
| MCP tool set (six tools) | Questions, checklist, approve as components | Copy as prompt (U8), layout audit (U9) |
| Stale-write check (`expectedVersion`) | Showcase scenarios | Mermaid sketch layer (U12) later |
| Agent setup prompt pattern | | |

Attribution: add `plugins/Muse/vendor/rfm/LICENSE` with the MIT text and "Copyright (c) 2026 Nathan Baschez", a `NOTICE`/README credit next to the existing Nico Bailon credit, and keep the spec's title and version. No upstream request (R7).

Naming (R2, R5): Muse writes RFM 0.2 files and says so; CLI is `muse open`. Muse never renames `comments:` or `suggestions:`, so files stay openable in Roughdraft.

Compatibility limit: Roughdraft's server only opens `.md` (`packages/server/src/index.ts:744`). For `.md`, compatibility means "opens in Roughdraft with every comment shown"; for `.mdx` it means "passes Roughdraft's own validator unmodified", because Roughdraft cannot open `.mdx`.

## 6. Revised phases

Phases 3 to 8 are now sequenced in [the combined plan](2026-12-28-muse-roadmap-plan.md) (2026-12-28). The decisions and file format here still apply.

Replaces phases 2-7 of the scope doc. Phase 0 (tags, security patch) and phase 1 (Poncho document layer) stay as written.

| Phase | Goal | Milestone (done when) | Effort |
| --- | --- | --- | --- |
| 0. Ground | Tags, security patch on master (in progress), decisions recorded | Unchanged from scope doc | in progress |
| 1. Poncho document layer | Unchanged | Unchanged | 1 week |
| 2. Format core | Vendor `rfm` with fixtures and MIT notice (R7); MDX preprocessor that lifts review spans before compile; block-level comments with `block:` and `target:` as extra endmatter keys. **Compatibility tests (R2):** (a) every Muse-written file passes `validateRoughdraftMarkdown` from the unmodified vendored copy; (b) golden `.md` files written by Muse, opened by the pinned `roughdraft` npm package in a browser test, show every comment and suggestion; (c) a file reviewed in Roughdraft and then in Muse keeps both sets of feedback and unknown keys | All RFM fixtures and tests (a)-(c) pass; a `.mdx` with all marker kinds compiles and round-trips byte for byte when nothing is edited | 1 week |
| 3. Renderer | `@mdx-js/mdx` compile, component registry on Poncho, React SSR to static HTML (no client React), build-time Mermaid, sanitized `Wireframe`, CSP; `.md` through the same path | Plan, handoff and a generated doc render offline in light and dark; bad input names its line | 1.5 weeks |
| 4. Review loop and CLI | Bun server (loopback, token, `Host` check, stale-write); `muse open <any .md or .mdx path> --json` (R5, R8) with Roughdraft's flags and JSON, blocks until Done Reviewing; `watch`, `start`, `status`, `stop`, `doctor`; vanilla client: select-to-comment, suggested edits on prose, threads, resolve, no text editing (R3); Done Reviewing with overall comment **and** Approve writing the sealed `agent-handoff.*` (R4) | An agent in each of Claude Code, Codex, Pi and OMP opens a file at an arbitrary path, waits, and gets the event JSON; reply, resolve and approve land on disk | 1.5 weeks |
| 5. MCP and skill | Six MCP tools on the same core; thin `do-muse` skill: write the doc, run `muse open --json`, act on feedback, reply and resolve, repeat; commands rewritten as MDX recipes for plans, recaps, handoffs, generated docs | Same loop works through MCP in one host; skill under 200 lines | 0.5 week |
| 6. Live chat and extras | Starts only after the phase 4 milestone passes on all four hosts (R6). Port chat drawer, presence, `/api/wait` long-poll, copy as prompt, layout audit from the collaboration branch onto the new blocks | Reader chats while the page is open; agent reply appears without reload; anchors survive an edit as `moved` | 1 week |
| 7. Empryo | `show` view built from the review index (inline summary, `choices` for approve/revise, `send()` with gathered comments); canvas morph over `.agents/muse/**` with `files://` pulse and status from frontmatter; desktop browser panel opens `muse open` | In Empryo a plan opens inline and on the canvas; feedback from either lands in the file and in the chat | 1 week |
| 8. DoSkills and GAP | Unchanged from scope doc phase 7 | `gap sync` installs; Plannotator links replaced | 0.5 week |

Total after phase 1: about 7 weeks including Empryo and DoSkills; the Roughdraft-equivalent core (phases 2-4) is about 4 weeks. Phase 7 (Empryo) can start after phase 5, in parallel with live chat.

Multi-host contract: the CLI is primary because every host can run a blocking shell command; MCP is optional for hosts that prefer tools; Empryo adds native views on top. Same file, same events everywhere.

## 7. Risks

| Risk | Effect | Mitigation |
| --- | --- | --- |
| MDX preprocessing breaks on edge cases (markers next to JSX tags, in props, in nested components) | Compile errors or lost comments | Never put inline markers inside JSX; fixtures for each placement; fall back to block-level comment |
| Long blocking `open` calls time out in some hosts | Agent loses the event | `watch --timeout` with resume from `sequence`, as Roughdraft does; document per-host limits |
| No direct text editing (R3, decided) | Readers who want to rewrite prose directly cannot | Suggested edits cover small changes; offer an "open source in editor" link |
| Roughdraft cannot open `.mdx` | "Openable in Roughdraft" fully holds only for `.md` | Say so in docs; validator-level test for `.mdx` |
| Roughdraft is quiet for 6 months | No upstream fixes | We own the vendored copy; fixtures pin behaviour |
| Two review models live at once (old `comments.json`, new in-file) | Confusion during transition | The rebuild drops the old store; no migration needed because no users remain |
| No `LICENSE` file upstream | Attribution dispute | Carry the MIT notice with Nathan's name next to the copied code (R7) |
| Approval in endmatter is editable by anyone | Forged approval | Keep the digest and sealed handoff as derived files; approval check recomputes the digest |

## 8. Effort summary

| Item | Weeks |
| --- | --- |
| Phase 1 Poncho document layer | 1 |
| Phases 2-4 core review loop | 4 |
| Phases 5-6 MCP, skill, live chat, extras | 1.5 |
| Phases 7-8 Empryo, DoSkills | 1.5 |
| **Total** | **about 8** |

## 9. Open questions for Ed

All eight answered on 2026-12-14; see Decisions at the top.

## 10. todo.txt section (proposed, not added)

```
Muse revival P2: vendor rfm with fixtures and MDX review preprocessor +muse id:muse-rd-p2 dep:muse-p1
Muse revival P3: MDX renderer on Poncho with SSR +muse id:muse-rd-p3 dep:muse-rd-p2
Muse revival P4: review loop and muse open CLI on four hosts +muse id:muse-rd-p4 dep:muse-rd-p3
Muse revival P5: MCP tools and thin do-muse skill +muse id:muse-rd-p5 dep:muse-rd-p4
Muse revival P6: live chat and extras after review loop passes on 4 hosts +muse id:muse-rd-p6 dep:muse-rd-p4
Muse revival P7: Empryo show view and canvas morph +muse id:muse-rd-p7 dep:muse-rd-p5
```
