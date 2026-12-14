# Muse revival - overview

Full version: [2026-12-14-muse-revival-scope.md](2026-12-14-muse-revival-scope.md)

```mermaid
flowchart LR
  P0[0 Clear ground: next] --> P1[1 Poncho docs layer]
  P0 --> P2[2 Real MDX core]
  P1 --> P2
  P2 --> P3[3 Commands]
  P2 --> P4[4 Review + safe server]
  P4 --> P5[5 Annotate + chat]
  P2 --> P6[6 Empryo views]
  P3 --> P7[7 DoSkills + GAP]
```

| Phase | Status | Done when |
| --- | --- | --- |
| 0 Clear ground | in progress | Old master tagged, your answers recorded |
| 1 Poncho document layer | waiting | Poncho shows callout, figure, table, code, tabs in light and dark |
| 2 Real MDX core | waiting | Every component renders from MDX; bad input names its line; works offline |
| 3 Commands on the core | waiting | Plan, recap, diff and project pages use only shared components |
| 4 Review layer | waiting | Approve writes the handoff; other machines are refused |
| 5 Annotate and chat | waiting | Comment on text, agent replies in the page |
| 6 Empryo | waiting | Plan opens inline and on the canvas; "Send to agent" reaches the chat |
| 7 DoSkills and GAP | waiting | `gap sync` installs it; Plannotator links point to Muse |

**Decided by Ed (2026-12-14)**

- Keep history: tag old master, build on a `rebuild` branch, merge normally, no force push.
- React for server-side rendering only; none in the browser.
- Plain Poncho skin; the Eldritch look is dropped.
- Poncho gets shared document components.
- Claude Code, Codex, Pi and OMP from day one.
- Security holes are patched on current master now.

**Goal**: bring Muse back on Poncho, with real MDX components, annotation, chat back to the session, and Empryo as the main place to see it.

**Now**: research is done. Nothing is built or committed.

**Next**: answer the questions below, then tag the old master and start phase 0.

**What we found**

- Muse's "MDX" is regex parsing with text-only props, so components cannot nest or take lists.
- Annotation and chat are already built on `feat/collaboration-surface`, never merged.
- Two security holes from July are still on the public master.
- Poncho has website parts only, no document parts yet.
- Upstream added build-time diagrams, page self-checks and reply-on-page since we forked.

**Risks**: the rebuild stalls half way; a React choice splits Muse and Empryo; big plans do not fit inline in Empryo.

**Your decisions**: keep history or start clean; allow React for server rendering; Poncho skin or Eldritch; let Poncho grow document parts; Empryo only or every host; keep Vite+; which commands stay; Cursor and OpenClaw; vendor Pele and re-link the fork; patch the old security holes now; DoSkills timing.
