# Muse as our Roughdraft - overview

Full version: [2026-12-14-muse-roughdraft-addendum.md](2026-12-14-muse-roughdraft-addendum.md)

Order of the remaining work: [2026-12-28-muse-roadmap-plan.human.md](2026-12-28-muse-roadmap-plan.human.md)

## Decisions (2026-12-14)

- Copy Roughdraft's format core and tests; build the page on Poncho.
- Files must stay openable in Roughdraft (tested in phase 2; Roughdraft itself only opens `.md`).
- Comments and suggested edits only, no text editing in the page.
- Keep Approve with the sealed handoff file next to Done Reviewing.
- Command is `muse open`, same flags and JSON as Roughdraft; works on any path you give it.
- Live chat waits until the review loop works in Claude Code, Codex, Pi and OMP.
- Ship the MIT licence with Nathan Baschez's name next to the copied code; no request upstream.

**Goal**: Muse reviews any generated doc, plan or handoff the Roughdraft way (feedback saved inside the file, agent waits until you click Done Reviewing), rendered with Poncho components.

**Now**: decisions made; nothing built. Phase 0 security patch is running in another lane.

**Next**: Poncho document parts, then the format core.

**Pick**: take Roughdraft's small format core (1,363 lines plus tests) and its command shapes. Build the page ourselves on Poncho. Skip its React editor because it cannot hold MDX.

```mermaid
flowchart LR
  F[plan.mdx on disk<br/>content + review marks] --> R[Muse renderer<br/>Poncho components]
  R --> P[Review page<br/>comment, suggest, approve]
  P -->|writes marks back| F
  P -->|Done Reviewing| A[Agent<br/>muse open --json returns]
  A -->|replies, edits| F
```

| Phase | Done when | Weeks |
| --- | --- | --- |
| 1 Poncho document parts | Callout, table, code, tabs show in light and dark | 1 |
| 2 Format core | Roughdraft tests pass; Muse files open in Roughdraft; MDX with comments compiles | 1 |
| 3 Renderer | Plans and docs render offline on Poncho | 1.5 |
| 4 Review loop + CLI | `muse open <any path> --json` with Done Reviewing and Approve works in Claude Code, Codex, Pi, OMP | 1.5 |
| 5 MCP + skill | Same loop through MCP; short skill | 0.5 |
| 6 Live chat | Only after phase 4 passes on all 4 hosts; agent replies show while the page is open | 1 |
| 7-8 Empryo, DoSkills | Inline and canvas views; installed through GAP | 1.5 |

About 8 weeks in total.

**Risks**: comments inside component props need a different anchor; long waits can time out in some hosts; Roughdraft cannot open `.mdx`, so compatibility there is checked by its validator only.
