# Muse on Poncho: the renderer (rd-p3)

Short version for Ed. Full plan: `docs/plans/2026-12-16-muse-poncho-renderer.md`.

**Status (28 Dec)** S0 to S7 are built. S8, removing the old renderer, is now U4 and U6 in `docs/plans/2026-12-28-muse-roadmap-plan.human.md`.

**TL;DR** Muse pages get rendered with Poncho's look and nothing else: no pink, purple or cyan, no Space Grotesk. Shared parts (status chips, charts, timeline) go into Poncho 0.3.0 first; review-only parts stay in Muse.

## See it

Real HTML on Poncho classes. Open in a browser and use the theme button.

- Status chips in a table: `/Users/ed/Developer/Atlas/Muse/.empryo/tmp/poncho-mockups/status-table.html`
- Bar and line charts: `/Users/ed/Developer/Atlas/Muse/.empryo/tmp/poncho-mockups/chart.html`

Both pass axe (WCAG 2.2 AA) in light and dark, at phone and desktop width.

## How a page gets made

```mermaid
flowchart LR
  A[plan.mdx] --> B[lift review marks]
  B --> C[compile MDX]
  C --> D[check props]
  D --> E[Poncho + Muse parts]
  E --> F[React on the server]
  F --> G[put marks back]
  G --> H[static HTML, light and dark]
```

React runs only while building. The page that opens has no React.

## What we have, what we build

| Part | Status |
| --- | --- |
| Callout, Figure, Code, Diff, Tabs, Steps, File tree | Poncho has it. Use as is |
| Table | Poncho has it. Extend so a cell can hold a chip |
| Stat tiles | Poncho has it. Add tone and an up/down trend word |
| Status chip: green, amber/yellow, blue, red, grey | New in Poncho |
| Chart: bar and line | New in Poncho |
| Timeline | New in Poncho |
| Decision matrix, risk register, status board | Muse recipes built from Poncho parts |
| Review marks and threads, questions, checklist, approve, Mermaid | Muse only |

## Chips without colour alone

| Tone | Glyph | Light | Dark |
| --- | --- | --- | --- |
| Done (ok) | check | `#1f7a3d` | `#5fd38a` |
| At risk (warn) | triangle | `#9a5b00` amber | `#f5c542` yellow |
| In review (info) | i | `#1d5fbf` | `#7fb2ff` |
| Blocked (stop) | crossed box | `#b42318` (exists) | `#f97066` (exists) |
| Not started | dashed ring | Poncho muted | Poncho muted |

Every chip prints its word. Worst measured contrast: 4.51:1 for a tone, 12.95:1 for chip text.

## One folder per component

```text
components/StatusChip/
  schema.ts     typed props
  render.tsx    Poncho classes only
  example.mdx   the example, also the test
  README.md     what it is for, a11y notes
```

A script builds the component list, the docs and the showcase from these folders. No more five lists to keep in sync.

## Order of work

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
  S7 --> S8[S8 remove old renderer]
```

Each step is one PR, and each one ends with a Muse-rendered HTML page you open in light and dark. No screenshots. The today-report gets real charts at S5. The review-marks doc renders on Poncho at S7, reusing the logic and tests from the `mito/review-mark-rendering` branch.

## Your answers (16 Dec)

All suggested answers accepted:

1. Green, amber/yellow and blue status colours go into Poncho. **Yes.**
2. Charts as plain SVG in Poncho, bar and line only. **Yes.**
3. zod for component props. **Yes.**
4. Old component names break, with an error that names the new part.
5. Review-mark code is reused in S7; that branch stays unmerged and untouched while in review.
6. Poncho is cloned to `~/Developer/Raincoat/Poncho`; work happens on a branch in its `.worktrees/`.
7. Mermaid tool: decide at S6.
8. Build on master in a fresh worktree.
