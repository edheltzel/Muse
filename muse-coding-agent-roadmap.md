# Muse Implementation Backlog (Coding-Agent Ready)

Target repo: `edheltzel/Muse`
Compiled: December 28, 2026 (merges the crew feature steal list + Open Artifacts and Grain findings)

**Merged on 2026-12-28 into `docs/plans/2026-12-28-muse-roadmap-plan.md`. Build from that plan, not from this file.** All open decisions in section 4 are answered there. This file stays only as the source of `M1` to `M14`.

How it overlapped with the plan that was already active:

| This document | Existing task |
| --- | --- |
| M8 | `rd-p3` slice S8 (cut-over, which deletes the old renderer) |
| M1 `status`/`stop`, M4, M5 approval, M14 `muse doctor` | `rd-p4` |
| M14 MCP server | `rd-p5` |
| M3 presence and delivery, M10 layout check, M12 `agent-reply`, M13 copy as prompt | `rd-p6`, which waits for `rd-p4` to pass on Claude Code, Codex, Pi and OMP |
| M2 Plannotator removal | `rd-p8` (DoSkills and GAP side) |
| M14 offline templates | `muse-templates-offline-mermaid` |
| Not covered here | `rd-p7` (Empryo) |

---

## 1. Repo Context & Existing Gaps

Muse is a local-first tool for static HTML diagrams/decks, local interactive MDX review plans with approval and handoff files, and single-file `muse open` using Roughdraft review marks. It enforces a strict parse5 HTML allowlist and uses the **Poncho** design system (warm paper, ink rules, single accent, no browser-side React).

Known internal gaps to fix as part of this backlog:
- The interactive review shell (`render.ts` + `review.css`) still uses the older boxed card layout instead of Poncho, and interactive review controls cannot coexist with Poncho document blocks on the same page.
- All four static templates (`architecture.html`, `data-table.html`, `mermaid-flowchart.html`, `slide-deck.html`) set `--text-dim` to ink at 10%, about 1.2:1 contrast in both themes, so secondary text nearly vanishes. The slide deck also has accent-orange title text, a gradient scrim on the closing slide, staggered reveal animations, and no print CSS.
- `server.ts` already exposes `/api/events` and `/api/wait`, but the browser never subscribes, `agent-reply` is never wired, and `muse open` reloads the whole page on every save.
- `server.ts` is missing the security headers, 64 KB body cap, and Content-Security-Policy that `muse open` and the Poncho renderer already enforce.
- `SKILL.md`, `references/interactive-plans.md`, `commands/generate-visual-plan.md` and `commands/generate-visual-recap.md` still route review to Plannotator, and `SKILL.md` contains outdated share-script paths.
- `commands/diff-review.md` asks for red/green panels, and it, `commands/generate-web-diagram.md` and `commands/project-recap.md` tell the agent to vary fonts and palette. All three contradict the Poncho rules in section 2.

---

## 2. Hard Constraints (Do NOT Violate)

Every coding agent working from this list must obey these rules:

- **Security:**
  - Loopback only (`127.0.0.1`). Never bind `0.0.0.0` or expose unauthenticated remote/Tailscale listeners.
  - Never hand client-readable auth tokens to served pages, never add permissive CORS, and never use `allow-scripts` + `allow-same-origin` iframes.
  - Keep Muse's strict parse5 allowlist rejection. Do not swap in DOMPurify.
- **Architecture:**
  - No browser-side React. Keep Muse fast, small, and dependency-light.
  - Viewer stays read-only: no turning the viewer into an in-page text editor and no freehand drawing/markup tools on slides.
  - No live-app proxying, hosted SaaS app, accounts, viewer tracking/analytics, multi-agent inbox, PPTX/MP4/GIF export, or in-browser diagram editors.
- **Poncho Visual System:**
  - No gradients, glow, blur/shadow depth tiers, rounded card stacks, pill badges, rainbow syntax highlighting, red/green diff panels, accent-colored body text, color-only status indicators, staggered slide animations, or per-page font/palette switching.
- **Delivery:**
  - One work unit per focused PR. Small frequent commits.
  - Every PR must include automated tests and concrete verification proof (command output, test results, or rendered screenshot). `vp run check` must pass, and the committed `runtime.mjs` must be rebuilt with `vp run visual-plan:build`.

---

## 3. Sequenced Work Units

### Phase 1 — Foundation, Security & Docs Cleanup

#### M1. Security & Background Server Lifecycle Parity
- **Goal:** Bring `server.ts` up to the same security and lifecycle bar as `open-review.ts` and the Poncho renderer.
- **Scope:**
  - Add hash-locked CSP to interactive plan pages.
  - Add 64 KB request body cap, `X-Frame-Options: DENY`, and `Referrer-Policy: no-referrer` to `server.ts`.
  - Enforce `assertNoSymlinkPath` on all normal renders.
  - Extend the existing Host-header test in `tests/review-server-security.test.ts` (it uses a hand-written list of read routes) into a standing route-inventory test that covers every registered route, including `/design/*`, `/assets/*`, `/static-export.html` and the POST routes.
  - Add `status`, `stop`, and idle-shutdown lifecycle handling to background servers. **Blocker:** see Open Decision 9; the browser holds no connection until M3, so an open page looks idle.
- **Done when:** Route-inventory test and security-header/body-cap/symlink tests pass; background server starts, reports status, stops cleanly, and exits after idle timeout.

#### M2. Remove Stale Plannotator References & Add Output-Type Guide
- **Goal:** Clean up outdated docs and help agents pick the right Muse output format.
- **Scope:**
  - Remove all Plannotator fallback references in `SKILL.md`, `references/interactive-plans.md`, `commands/generate-visual-plan.md` and `commands/generate-visual-recap.md`, and update the assertion in `tests/agent-packaging.test.ts` that requires the Plannotator line.
  - Remove the red/green and varied font/palette instructions from `commands/diff-review.md`, `commands/generate-web-diagram.md` and `commands/project-recap.md`.
  - Fix outdated share-script paths and reconcile `comments.json` vs. `.muse-review/` documentation.
  - Add a concise output-type selection guide to `SKILL.md` (when to use diagram vs. interactive plan vs. recap vs. slide deck, plus a default pick when the user does not name a type).
- **Done when:** Zero Plannotator references remain under `plugins/Muse/` (the changelog and historical plans keep theirs), no command contradicts the Poncho rules, share paths match actual scripts, the output-type guide is in `SKILL.md`, and `tests/agent-packaging.test.ts` passes.

---

### Phase 2 — Live Review Loop & Comment Ergonomics

#### M3. Live Updates, Scroll Preservation & Agent Delivery States
- **Goal:** Make review pages update live without disrupting reading or losing unsent comments, and make agent status unambiguous.
- **Scope:**
  - Subscribe the browser to `/api/events` and watch plan files on disk.
  - Update `muse open` review marks and plan content in place without full-page reloads (keep scroll-anchor restoration as a fallback whenever a reload occurs).
  - Never wipe an open or unsent comment draft on file update.
  - Show whether an agent is actively listening.
  - Track per-send feedback delivery states (`waiting`, `taken`, `done`, `stopped`, `failed`). When no agent is listening, show a clear notice with next-step actions (e.g., open/hand off to a session). **Blocker:** see Open Decision 10.
- **Done when:** Editing a plan file on disk updates the open browser view in place while preserving scroll position and unsent comment text; delivery states render accurately for each send.

#### M4. Inline Comment Popover, Stable Anchoring & Unsent-Comment Guard
- **Goal:** Replace clunky prompts with a reliable inline commenting flow that survives edits.
- **Scope:**
  - Replace browser `prompt()` with an inline comment popover.
  - Support multi-line text selections plus commenting on diagrams and tables.
  - Use the anchoring model already decided in the Roughdraft addendum: inline review marks for prose, and `block:` / `target:` endmatter keys for tables and diagrams. Port the `exact` / `moved` / `orphaned` drift states from `anchoring.ts` at tag `archive/collaboration-surface`.
  - When an anchored element moves or disappears, flag the comment ("spot may have changed") and surface unplaced comments in a dedicated list.
  - Warn before dropping an unsent comment ("Keep editing" / "Discard") when closing comment mode or navigating away.
- **Done when:** Reviewer can comment inline on prose, tables, and diagrams without `prompt()`; edits that shift text either re-anchor or surface clearly as shifted/unplaced; unsent comment warning fires on exit.

#### M5. Structured Intent-Labeled Comments & Machine-Readable Handoff
- **Goal:** Make review feedback unambiguous for coding agents and support non-blocking approval.
- **Scope:**
  - Add intent labels to every comment: `issue`, `suggestion`, `question`, `nitpick`, `todo`, `praise`.
  - Add a blocking vs. non-blocking toggle per comment so non-blocking comments do not prevent approval.
  - Add an "Approve with notes" outcome that carries non-blocking notes into `agent-handoff.*`.
  - Emit one structured machine-readable record per feedback item (anchor, intent, blocking flag, required action, status, owner).
  - Give the agent a machine-readable record on revision requests as well as final approval. **Blocker:** whether that record may be named `agent-handoff.*` is Open Decision 7; today that file means "approved".
- **Done when:** Handoff schema is validated by tests for approve, approve-with-notes, and request-revisions flows.

#### M6. Round-by-Round Plan Diffs, Safe Versioning & Save Conflict Check
- **Goal:** Let reviewers inspect only what changed since the last round without risking overwritten work.
- **Scope:**
  - Save named revision checkpoints (short summary + optional note + which agent wrote that version) and expose a version switcher (`v1`, `v2`, `v3`) at the same local URL.
  - Show round-by-round diffs between any two revisions (respecting Poncho — no red/green diff panels).
  - Non-destructive restore: restoring an older version takes a safety snapshot and saves the restored content as a brand-new version (never deletes later history). **Blocker:** see Open Decision 8.
  - Optimistic conflict check on save. `muse open` already refuses stale writes with a SHA-256 version check (`document-review.ts`); reuse it for plan folders and add the side-by-side view of both versions.
- **Done when:** Version history, round-by-round diff view, non-destructive restore, and concurrent-write conflict detection all pass automated tests.

#### M7. Skeleton-First Live-Filling Plans *(depends on M3)*
- **Goal:** Let agents open a long plan or recap immediately with pending section placeholders and stream completed sections in place while the reviewer reads.
- **Scope:**
  - Support a `"pending"` section placeholder marker in plan/recap MDX/HTML.
  - Update completed sections in place over `/api/events` as the agent writes them.
- **Done when:** Opening a skeleton plan renders clean Poncho placeholders that fill in live without scroll jumps.

---

### Phase 3 — Poncho Cohesion, Slides & Review Navigation

#### M8. Unify the Interactive Review Shell onto Poncho
- **Goal:** Eliminate visual drift between static Poncho pages and interactive review pages.
- **Scope:**
  - Migrate `render.ts` and `review.css` (interactive plans, recaps, component explorer) off the older boxed card layout onto Poncho's document layout.
  - Allow Poncho document blocks and interactive review controls to coexist cleanly on one page.
- **Done when:** Interactive plans, recaps, and component explorer render in Poncho with zero boxed-card regressions or Poncho rule violations.

#### M9. PR-Style Review Navigation & Margin Threads
- **Goal:** Make long plans and multi-file reviews fast to scan and track.
- **Scope:**
  - Sticky outline / table of contents marking the active scroll section, with fold/expand per heading section.
  - "Seen" toggle per section/file with progress indicator (e.g., `3 of 9 seen`) and automatic "Changed since you saw it" flags after a new revision.
  - Side-margin comment threads on wide viewports, next/previous open-comment keyboard and button jumps, and one-line folded resolved threads.
  - Wide tables and diagrams scroll sideways independently with a subtle faded overflow edge (keeps prose readable on narrow windows/phones).
  - One-click copy table as Markdown or PNG.
- **Done when:** Sticky TOC, seen-tracking, margin threads, comment jumps, sideways table/diagram scroll, and table copy work across desktop and narrow viewports.

#### M10. Slide Deck Poncho Fix, Print/PDF Export & Layout QA Check
- **Goal:** Make Muse slide decks readable, printable, linkable, and impossible to clip silently.
- **Scope:**
  - Fix `--text-dim` contrast in all four static templates, and the slide Poncho breaks (accent-orange title text, gradient closing slide, staggered reveals).
  - Add `@media print` CSS placing one slide cleanly per page for PDF export.
  - Add stable `#slide-<id>` deep links that survive slide reordering, `#slide-<n>` for position, and `.only` for a clean view without chrome. None of these exist today.
  - Add an automated "check layout" pass (CLI/headless check) that measures text overflow/clipping, overlapping elements, and low contrast, refuses clipped slides, and links each issue to its slide.
  - Optional: presenter view and thumbnail overview rail.
- **Done when:** All four static templates pass contrast checks in light and dark, the slide template passes Poncho checks and prints 1 slide per page cleanly, `#slide-<id>` survives reorder, and layout check catches deliberate overflow/overlap/contrast breaks.

#### M11. Unified Diagram Viewer Everywhere
- **Goal:** Replace four divergent diagram viewers (`client.ts`, `diagram-client.ts`, `mermaid-flowchart.html`, `slide-deck.html`) with one consistent experience.
- **Scope:**
  - Standardize zoom, pan, fit, `1:1` and double-click-to-fit across all diagram-capable pages based on `mermaid-flowchart.html`. Take expand-in-place, the focus trap and Escape handling from `diagram-client.ts`; `mermaid-flowchart.html` expands into a new tab.
- **Done when:** Every diagram surface uses the single shared viewer module with identical controls and keyboard/pointer behavior.

---

### Phase 4 — High-Value Follow-Ups (Tier 2)

#### M12. Inline Agent Q&A (`agent-reply`) & Decision Records
- **Goal:** Let reviewers ask clarifying questions without triggering edits, and preserve decision rationale.
- **Scope:**
  - Wire up `agent-reply` in comment threads (referencing prior exploration on `archive/collaboration-surface` if helpful).
  - Add structured decision records (winning option, why others lost, who decided, short resolution note on resolved threads, dated log of answered questions).
- **Done when:** A reviewer can post a question comment, receive an `agent-reply` inline without modifying the plan file, and resolve threads with a stored rationale.

#### M13. PR Walkthrough Recipe & Line-Level Diff Comments
- **Goal:** Standardize agent-generated PR walkthroughs for reviewers who were not in the coding session.
- **Scope:**
  - Add a fixed PR walkthrough recipe/template: user problem, before/after behavior, changed-file map, architecture notes, a test checklist separating checks already run from manual checks still needed, known limits, and open questions.
  - Require every claim to link to a repository file path, forbid invented test results, stamp `"Made from commit <sha>"`, and include a one-line header note: review map, not merge authority (can go stale after new commits).
  - Order large diffs architecture-first, allow line/range comments on diffs, and add one-click "Copy all comments as a prompt."
- **Done when:** Generating a PR walkthrough produces all required sections with commit stamp, file links, and line-level diff commenting.

#### M14. Offline Static HTML, Share-Link Hardening & Harness Ergonomics
- **Goal:** Make exported HTML truly offline, harden shared links, and smooth daily agent workflows.
- **Scope:**
  - Remove CDN font and jsDelivr Mermaid dependencies from static HTML templates so exported pages work 100% offline.
  - Add `X-Robots-Tag: noindex` to `share.sh` outputs and optional password protection passed via environment variable (never CLI args). **Blocker:** see Open Decision 11.
  - Add optional headless-browser visual QA contact sheet for pages/slides.
  - Add harness ergonomics: local MCP server for render/review, `muse doctor` health check, auto-open hooks on plan completion, and side-drawer preview of referenced source files.
- **Done when:** Static HTML renders cleanly with network disabled; `share.sh` sets `noindex` and supports env-var password; `muse doctor` verifies local setup. **Blocker:** the contact sheet, MCP server, auto-open hooks and side drawer have no acceptance check yet.

---

## 4. Open Product Decisions (Decision 6 blocks the whole sequence; others block the unit named)

If a coding agent hits one of these before the owner answers, ask or make it configurable rather than hardcoding silently:

1. **Comment defaults:** Should plan comments default to **blocking** or **non-blocking** (with an explicit blocking toggle)?
2. **Approve with notes:** Confirm adding an **"Approve with notes"** outcome that writes non-blocking notes into `agent-handoff.*`.
3. **Accepted suggestions:** When a reviewer accepts an inline suggestion, should Muse **only record it in the handoff** for the agent to apply (keeping the viewer strictly read-only), or edit the file directly? *(Default: handoff-only to preserve the read-only viewer rule.)*
4. **Plan review storage:** *Decided 2026-12-14 (Roughdraft addendum, section 4): inline review marks and endmatter in the source file. `plan-state.json` and `comments.json` stop being the record.*
5. **Single-file handoffs:** *Decided 2026-12-14 (R4) and in the repo contract: Approve writes the sealed `agent-handoff.*`; Done Reviewing returns feedback and is never approval. Approve is not built for `muse open` yet (`rd-p4`).*
6. **Which plan is active (blocks everything):** Does this backlog replace `rd-p3` to `rd-p8`, or feed into them? This also settles M8: the approved renderer plan deletes `render.ts`'s old layout (S8), while M8 migrates it, and M3 to M7 would be built on that old shell if M8 stays in Phase 3.
7. **Handoff on revision requests (M5):** `agent-handoff.*` is generated only after approval today, so an agent may treat its existence as permission to build. Use a separate file for revision requests, or change the meaning of this one?
8. **Version restore (M6):** Restoring writes the plan file, but the viewer is read-only. Is restore an exception, or an agent/CLI action? Where are revisions stored?
9. **Server lifecycle (M1):** What counts as idle, how long is the timeout, and where does `status`/`stop` find a running server?
10. **Delivery states (M3):** How does an agent report `done`, `stopped` or `failed`? `/api/wait` only shows that it is listening or took the feedback.
11. **Share password (M14):** `share.sh` deploys one static file to Vercel, which cannot check a password by itself. Which mechanism is acceptable?

---

## todo.txt

No `M1`-`M14` tasks are in `todo.txt` yet; adding them waits on Open Decision 6. Existing open tasks: `rd-p3`, `rd-p4`, `rd-p5`, `rd-p6`, `rd-p7`, `rd-p8`, `muse-templates-offline-mermaid`.

Review complete
