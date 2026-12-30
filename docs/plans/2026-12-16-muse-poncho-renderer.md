---
title: "Muse rd-p3: the renderer on Poncho"
date: 2026-12-16
status: S0 to S7 built (Poncho PRs 3 and 4 still open); S8 moved to docs/plans/2026-12-28-muse-roadmap-plan.md (U4, U6)
extends: docs/plans/2026-12-14-muse-roughdraft-addendum.md (phase 3), docs/plans/2026-12-14-muse-revival-scope.md (section 6)
human: docs/plans/2026-12-16-muse-poncho-renderer.human.md
todo: rd-p3 (Muse todo.txt)
---

# Muse rd-p3: the renderer on Poncho

## 1. Summary

Muse stops drawing its own look. Every Muse page is rendered by `@mdx-js/mdx` and React on the server (no React in the browser) and uses Poncho's tokens, base patterns and document parts. Parts that any docs page needs (status chip, rich table cells, chart, timeline) go into Poncho first, as Poncho 0.3.0. Parts that only a review tool needs (review marks, threads, questions, approve) stay in Muse and use Poncho tokens. Each component is one folder with a typed schema, a renderer, an example and a README. A generator builds the registry and the docs from those folders, so the five hand-synced lists go away.

Ed's ask (16 Dec): "use the Poncho design system as its base ... if it's a table and we need to have red, yellow, blue, and green chips on it, then we'll design that in essence of accessibility, but use Poncho as its default design system."

Mock-ups, real HTML on Poncho 0.2.2 classes plus the proposed CSS (axe clean in light and dark at 375 and 1280 px):

- `.empryo/tmp/poncho-mockups/status-table.html` (main checkout)
- `.empryo/tmp/poncho-mockups/chart.html` (main checkout)

## 2. Evidence this plan rests on

| Fact | Source |
| --- | --- |
| Poncho master is f6d7e60, `patterns/VERSION` 0.2.2 | `gh repo clone edheltzel/Poncho`, 16 Dec |
| Poncho PR #1 (merged 15 Dec) added 10 document parts: Doc, Callout, Figure, Table, Code, Diff, Tabs/Tab, Steps/Step, FileTree, Stats/Stat | `patterns/document.ts`, `patterns/react/document.tsx`, `patterns/astro/*.astro`, `patterns/document.css` |
| Every Poncho block root carries `id`, `data-block-id` and `data-block`; ids come from `blockId`/`resolveId`; `assertUniqueBlockIds` checks a page | `patterns/document.ts` |
| Poncho already compiles MDX with its React parts and `renderToStaticMarkup` in its own checks | `checks/mdx.tsx` |
| Poncho checks: typecheck, Astro/React parity, ids, screenshots, regress, mdx, axe in both themes | `checks/package.json` |
| Poncho tokens have `--stop` and `--accent` only. No ok, warn or info colour | `patterns/tokens.css` |
| Poncho `Table` cells are `string \| number`, so a chip cannot sit in a cell today | `patterns/document.ts` |
| Base patterns already have `.chip`, `.chip--ink`, `.stamp`, `.meter`, `.tile`, `.num`, `.table` | `patterns/patterns.css` |
| The scope's local Poncho path (`~/Developer/RDMLabs/Raincoat`) does not exist; `~/Developer/Raincoat` holds only `todo.txt` | shell, 16 Dec |
| Muse has 22 components in `MDX_COMPONENT_NAMES`, a regex block loader, an Eldritch `DESIGN.md` and a 772-line client string | `shared.ts`, `mdx-loader.ts`, `client.ts` at da8a53d |
| `@mdx-js/mdx` is a dev dependency today; React and zod are not installed | `package.json` |
| `mito/review-mark-rendering` (head 0fa3dc1, not merged) adds `review-render.ts` (256 lines), `tests/review-render.test.ts` (231), `tests/runtime-split.test.ts`, `runtime-review.mjs`, `scripts/build-runtime.ts` | `git diff --stat master...mito/review-mark-rendering` |
| The example docs use 13 old names, and draw 4 charts as `Wireframe` boxes with inline styles | `.empryo/tmp/today-report/source/plan.mdx`, `.empryo/tmp/review-marks/plan/plan.mdx` |

## 3. Inventory: what exists, what to extend, what to build

| Need | Poncho 0.2.2 | Plan | Lives in |
| --- | --- | --- | --- |
| Prose, headings, lists, quotes, inline code | `Doc` + `.doc` | use as is | Poncho |
| Callout (note, tip, warn, stop) | `Callout` | use as is | Poncho |
| Figure with numbered caption | `Figure` | use as is; Chart and Mermaid sit inside it | Poncho |
| Table | `Table` | **extend**: rich cells (`Cell = string \| number \| { chip: { tone, label } } \| { node }`); React and Astro accept node cells | Poncho |
| Status chip (red, yellow, blue, green, neutral) | `.chip` only (muted, no tone) | **new** `StatusChip` + tokens `--ok`, `--warn`, `--info` (`--stop` exists) | Poncho |
| Stat tiles | `Stats`/`Stat` (label, value, delta) | **extend**: optional `tone` and `trend` (up, down, flat), trend also printed as text | Poncho |
| Steps | `Steps`/`Step` (done, current, todo) | use as is | Poncho |
| Timeline (dated events) | none | **new** `Timeline` > `Event` (date, title, status) | Poncho |
| Chart, bar and line | none | **new** `Chart` (server SVG, data table fallback) | Poncho |
| Code, Diff | `Code`, `Diff` | use as is | Poncho |
| Tabs | `Tabs`/`Tab` + `tabs.js` | use as is | Poncho |
| File tree | `FileTree` | use as is | Poncho |
| Decision matrix | none | **recipe**: Table + StatusChip + a weighted score column | Muse |
| Risk register | none | **recipe**: Table + StatusChip for likelihood and impact | Muse |
| Status board, plan summary | none | **recipe**: Stats + Table | Muse |
| Mermaid diagram | none | Muse part: Figure + build-time SVG + zoom and pan script | Muse |
| Review marks, comment badges, threads | none | Muse part, ported from `review-render.ts` | Muse |
| Question form, checklist, approve | none | Muse parts (they post to the review server in rd-p4) | Muse |
| Wireframe | none | Muse part, sanitized HTML, never for charts | Muse |

Poncho's rule decides the split: a part goes into Poncho when a normal docs page would also use it. Status chip, rich table cells, chart and timeline pass. Review marks, questions and approve do not.

### Old name to new name

| Old Muse name | New |
| --- | --- |
| PlanSummary | recipe `PlanSummary` (Stats + Callout) |
| StatusDashboard | recipe `StatusBoard` (Stats with tone) |
| DecisionMatrix | recipe `DecisionMatrix` |
| ArchitectureDiagram | `Mermaid` in a Figure |
| ImplementationTimeline | `Steps` (ordered work) or `Timeline` (dated events) |
| RiskRegister | recipe `RiskRegister` |
| FileMap, FileTree | `FileTree` |
| AnnotatedCode | `Code` with `highlight` |
| DiffTabs | `Tabs` of `Diff` |
| ApiSurface, DataModel | `Table` |
| Wireframe | `Wireframe` (Muse), or `Chart` when it was a chart |
| BeforeAfter, StateGallery | `Tabs` of `Figure` |
| ApprovalGate | `Approve` |
| QuestionForm | `Ask` |
| Checklist | `Checklist` |
| CommentAnchor | review marks (CriticMarkup), no component |
| Callout, Tabs, Table | Poncho parts of the same name |

## 4. Component contract

One folder per component. Poncho parts get a thin Muse wrapper folder too, so the registry has one shape.

```text
plugins/Muse/components/
  StatusChip/
    schema.ts       name, family, props schema, children rule, block kind
    render.tsx      React server component, Poncho/Muse classes only
    example.mdx     the canonical example (also showcase and test fixture)
    README.md       purpose, props (generated table), accessibility, do and don't
  registry.generated.ts   built by scripts/gen-registry.ts, never edited
```

`schema.ts` shape:

```ts
export default defineComponent({
  name: "StatusChip",
  family: "poncho",            // poncho | recipe | muse
  props: z.object({
    tone: z.enum(["ok", "warn", "info", "stop", "neutral"]),
    label: z.string().min(1),
    id: z.string().optional(),
  }),
  children: "none",            // none | markdown | only:<Names>
  block: false,                // true: root gets id + data-block-id + data-block
});
```

Rules:

- Props are validated when the page compiles. A bad prop, a missing required prop, an unknown tag or a child the `children` rule forbids fails the build with `file:line:column` and the component name.
- `render.tsx` returns only Poncho classes (`doc-*`, base patterns) or Muse classes (`muse-*`) that are built on Poncho tokens. No inline colours, no fonts other than Poncho's.
- Block components always get an explicit id. The id rule is Poncho's `resolveId`, seeded from the Muse block id so review anchors stay stable.
- Muse's pipe-row body stays as authoring sugar for `Table`, `StatusBoard`, `DecisionMatrix` and `RiskRegister` (agents write it easily). The wrapper parses it into Poncho props before rendering. A `[ok] Done` cell token becomes a chip.
- `example.mdx` must render without errors and pass axe in both themes. That is the component's test.

### The registry replaces the hand-synced lists

`scripts/gen-registry.ts` reads every `components/*/schema.ts` and writes:

1. `registry.generated.ts`: the `{ Name: render }` map handed to MDX as `components`, plus the schema map for validation.
2. `references/mdx-components.md`: generated from schemas and READMEs.
3. The component showcase page: every `example.mdx` in one document.
4. JSON Schema per component (`z.toJSONSchema`) for rd-p5's MCP tools.

It replaces: `MDX_COMPONENT_NAMES` and its meta in `shared.ts`, the switch in `components.ts`, the hand-written `mdx-components.md`, the component-library fixture list and the per-component list in `tests/interactive-plan.test.ts`. A test runs the generator in check mode and fails when any generated file is stale. The `AGENTS.md` "Component-library fixture" section shrinks to "add a folder, run the generator".

## 5. Render path

```mermaid
flowchart LR
  A[plan.mdx or .md] --> B[liftReviewLayer]
  B --> C["@mdx-js/mdx compile"]
  C --> D[validate props by schema]
  D --> E[run with registry]
  E --> F[renderToStaticMarkup]
  F --> G[resolveReviewMarks]
  G --> H[page shell + CSP]
  H --> I[dist/index.html]
```

- Same pipeline Poncho proves in `checks/mdx.tsx`: `compile`, `run` with `react/jsx-runtime`, `renderToStaticMarkup`.
- `.md` goes through the same path with `format: "md"`.
- Mermaid renders to SVG at build time (tool is Q7). The browser only adds zoom, pan and expand.
- Page shell links `tokens.css`, `patterns.css`, `document.css`, `muse.css`. CSP: `default-src 'none'; style-src 'self'; img-src 'self' data:; font-src 'self'; script-src` with hashes for `tabs.js`, the theme script and the Mermaid zoom script. Static export inlines the CSS and keeps the same script hashes.
- Theme: `data-theme` on `<html>`, light and dark, default from `prefers-color-scheme`, a toggle in the page header.
- Poncho is adopted the Poncho way: copy `patterns/` into `plugins/Muse/design/patterns/` and keep its `VERSION`. A test fails if the copy differs from the pinned version's files.
- `plugins/Muse/DESIGN.md` becomes Poncho's `DESIGN.md` plus a short "Muse skin" section that says: plain Poncho, no extra palette. Eldritch, Space Grotesk and Barlow Condensed are removed. The resolver order (project, `~/.agents/DESIGN.md`, shipped) stays.
- `AGENTS.md` "No React" becomes "No React in the browser"; the Design rules section is rewritten for Poncho.

## 6. Accessibility rules

Global, for every component:

- Colour is never the only signal. A tone always has a printed word, and a glyph or shape too.
- Text contrast is at least 4.5:1, and glyphs, borders, chart marks and focus rings at least 3:1, in light and in dark. Measured, not guessed.
- Decorative glyphs are `aria-hidden`. The words carry the meaning.
- Works without JavaScript. Scripts only add (tabs, Mermaid zoom, theme toggle).
- Visible focus on every interactive element (Poncho section 8), targets at least 40 px for touch where they are controls.
- Motion respects `prefers-reduced-motion`.
- Every `example.mdx` passes axe (WCAG 2.2 A and AA plus best practice) in both themes.

Per component:

| Component | Rule |
| --- | --- |
| StatusChip | Label required by schema. Glyph per tone: check (ok), triangle (warn), i (info), crossed box (stop), dashed ring (neutral). Chip text is `--ink` on a 12% tint. Measured: tone 4.51:1 worst case, ink on tint 12.95:1 worst case |
| Table | Caption required by schema. `th scope`. Scroll region is focusable with an `aria-label`. Row headers when the first column names the row. Numbers right-aligned with tabular figures |
| Chart | `role="img"` with `<title>` and `<desc>` (desc required by schema, written by the author). Values printed on the chart. Series differ by dash and marker shape, and the key says so in words. A `<details>` "Show the data as a table" holds a real Table. No hover-only data. Bar and line only |
| Stats / StatusBoard | Value and label in reading order. Trend arrow is `aria-hidden`; the trend word is printed |
| Callout | Tone word printed (Note, Tip, Warning, Stop). `role="note"` |
| Steps / Timeline | Status word printed. Ordered list semantics. Dates in `<time datetime>` |
| DecisionMatrix, RiskRegister | Table rules plus chips. The chosen option is marked with a word, not only a fill |
| FileTree | Nested lists. Folders marked in text, not by icon only |
| Code, Diff | Focusable scroll region. Added and removed lines use `ins`/`del` and a +/- sign |
| Tabs | Poncho `tabs.js` roles and arrow keys. Without JS every panel shows with its label |
| Mermaid | SVG with `role="img"` and the figure caption as its name. Source is kept in a `<details>`. Zoom buttons are real buttons with names |
| Review marks | `<mark>`, `<ins>`, `<del>` plus a visually hidden "suggested addition by X" or "comment by X". Comment badges are buttons with `aria-expanded` and `aria-controls` pointing to the thread |
| Ask, Checklist, Approve | Real form controls with labels and fieldsets; errors tied with `aria-describedby` |

## 7. Slices, in order

Each slice is one PR. Proof is always Muse's own rendered HTML, light and dark, that Ed opens: `.empryo/tmp/rd-p3/<slice>/index.html` (with the theme toggle) plus `light.html` and `dark.html`. No screenshots. Every slice ends with `vp run check` green (Muse) or `bun run check` green (Poncho).

```mermaid
flowchart LR
  S0[S0 Poncho chips] --> S1[S1 Poncho chart]
  S0 --> S4[S4 chips in Muse]
  S2[S2 Muse shell] --> S3[S3 registry]
  S3 --> S4
  S4 --> S5[S5 chart in Muse]
  S1 --> S5
  S5 --> S6[S6 recipes + Mermaid]
  S6 --> S7[S7 review marks]
  S7 --> S8[S8 cut-over]
```

| Slice | Repo | Work | Proof | Done when |
| --- | --- | --- | --- | --- |
| S0 | Poncho | Tokens `--ok` `--warn` `--info` (light and dark); `StatusChip` in TS, React, Astro and CSS; Table rich cells; Stat tone and trend; showcase and checks; `VERSION` 0.3.0 | Poncho showcase page section, light and dark | parity, axe, regress green; contrast table in the PR |
| S1 | Poncho | `Chart` (bar, line) and `Timeline`/`Event`; server SVG; data table fallback | Poncho showcase section | same checks; output is byte-equal in React and Astro |
| S2 | Muse | `vp add react react-dom zod`, move `@mdx-js/mdx` to dependencies; copy Poncho 0.3.0 `patterns/`; new `DESIGN.md`; new `render-page.ts` (compile, run, SSR, shell, CSP) behind a flag next to the old renderer | a plain `.md` and an `.mdx` with Callout, rendered | old tests still pass; CSP blocks an inline script in a test |
| S3 | Muse | Component contract, `defineComponent`, prop validation with `file:line:column`, `gen-registry.ts`, wrappers for the 10 Poncho parts | generated showcase of all 10 | stale-registry test; bad-prop test names the line |
| S4 | Muse | StatusChip, Table pipe sugar with `[tone] label` cells, StatusBoard | the mock-up table, now rendered by Muse | axe clean both themes |
| S5 | Muse | Chart and Timeline wrappers | today-report with real charts in place of the 4 Wireframes | axe clean; the data tables match the source numbers |
| S6 | Muse | Recipes (DecisionMatrix, RiskRegister, PlanSummary), Mermaid at build, Wireframe, Ask, Checklist, Approve | today-report fully on new names | every `example.mdx` renders; Mermaid shows SVG without JS |
| S7 | Muse | Port review marks (section 8) | `.empryo/tmp/review-marks/plan` rendered with marks and threads | ported tests pass; no raw CriticMarkup on the page |
| S8 | Muse | Cut-over: switch the flag, delete the regex loader, `components.ts`, the client CSS string and Eldritch; rebuild `runtime.mjs`; update `AGENTS.md`, README and `references/` | component showcase + both example docs | `vp run check` green; `runtime.mjs` self-contained; bundle size before and after in the PR |

S0 and S2 can run in parallel. If Poncho review lags, S4 and S5 build against the Poncho branch copy and re-copy at merge.

## 8. Review marks: port from `mito/review-mark-rendering`

Port, do not merge. That branch wires marks into the old `render.ts`, which S8 deletes.

- Take `review-render.ts` and `tests/review-render.test.ts` at 0fa3dc1 with `git show`, and record the SHA in the PR body.
- Keep its logic: `liftReviewForRender`, `buildThreads`, `reviewIdPrefix`, the raw-context guard (`insideRawContext`: no marks inside tags, code or diagrams), `resolveReviewMarks` and `reviewSummaryHtml`.
- Change its output: the mark and thread markup moves to Muse classes on Poncho tokens (`muse-mark`, `muse-thread`, `muse-badge`). Additions use `--ok`, deletions `--stop`, comments `--info`, highlights `--accent`, each with a printed kind word.
- Keep the lazy review chunk idea from `runtime-split.test.ts`: pages without marks do not load review code.
- Tests: the ported test file must pass with only expected-markup updates. Each changed expectation is listed in the PR.
- `rd-p3-marks` in `todo.txt` stays open until S7 lands, then closes with S7's PR.

## 9. Risks

| Risk | Effect | Mitigation |
| --- | --- | --- |
| Poncho review lags | S4 and S5 wait | S2 and S3 first; build against the Poncho branch copy |
| New Poncho tokens reach every adopter (Mail Clerk, DoSkills) | Their copies drift | 0.3.0 adds only; nothing changes for pages that do not use the new parts |
| Yellow on warm paper | Pure yellow fails 3:1 | Amber `#9a5b00` in light, yellow `#f5c542` in dark; measured |
| React and zod grow `runtime.mjs` | Slower cold start on four hosts | Measure before and after in S2 and S8; keep the review chunk lazy |
| Mermaid at build needs a browser or Pele | Build gets heavy or slow | Q7; fallback is the source in `<details>` |
| Old documents use old names | They stop rendering | Q4: hard break with a clear error that names the new component, plus the table in section 3 |
| `mito/review-mark-rendering` keeps moving | The port goes stale | Port at a recorded SHA; S7 re-checks the branch head |
| Charts written by hand in SVG miss cases | Odd scales, long labels | Bar and line only; tests for 0, negatives, one point and long labels |
| No local Poncho checkout | Slow Poncho work | Q6 |

## 10. Ed's answers (16 Dec 2026)

Ed accepted every recommended answer.

1. **Status colours.** Yes: add `--ok` (green), `--warn` (amber in light, yellow in dark) and `--info` (blue) to Poncho 0.3.0.
2. **Charts.** Yes: hand-written server SVG in Poncho, bar and line only.
3. **Schemas.** Yes: zod 4 for props.
4. **Old component names.** Hard break, with an error that names the new part.
5. **Review-mark branch.** Port `review-render.ts` in S7. Leave `mito/review-mark-rendering` unmerged and untouched while it is in review.
6. **Poncho checkout.** Clone to `~/Developer/Raincoat/Poncho`. Poncho work happens on a branch in a worktree under its `.worktrees/`, never on Poncho master.
7. **Mermaid at build.** Decide at S6.
8. **Branch.** Build on master in a fresh worktree; `mito/muse-on-poncho-renderer` is that worktree.

## 11. todo.txt section (proposed, not added)

```text
Muse rd-p3 S0 Poncho 0.3.0 status tokens, StatusChip, rich Table cells +muse id:rd-p3-s0 dep:rd-p3
Muse rd-p3 S1 Poncho Chart and Timeline +muse id:rd-p3-s1 dep:rd-p3-s0
Muse rd-p3 S2 SSR shell on Poncho with CSP +muse id:rd-p3-s2 dep:rd-p3
Muse rd-p3 S3 component contract and generated registry +muse id:rd-p3-s3 dep:rd-p3-s2
Muse rd-p3 S4 StatusChip and Table in Muse +muse id:rd-p3-s4 dep:rd-p3-s3 dep:rd-p3-s0
Muse rd-p3 S5 Chart and Timeline in Muse +muse id:rd-p3-s5 dep:rd-p3-s4 dep:rd-p3-s1
Muse rd-p3 S6 recipes, Mermaid at build, Muse parts +muse id:rd-p3-s6 dep:rd-p3-s5
Muse rd-p3 S7 review marks ported on Poncho +muse id:rd-p3-s7 dep:rd-p3-s6
Muse rd-p3 S8 cut-over, delete the old renderer +muse id:rd-p3-s8 dep:rd-p3-s7
```
