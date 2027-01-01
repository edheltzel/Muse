# Muse roadmap - one plan

```mermaid
flowchart LR
  A[1 Quick fixes] --> B[2 One review tool]
  B --> C[3 MCP and recipes]
  B --> D[4 Live agent]
  B --> E[5 Reading and versions]
  C --> F[6 Slides and sharing]
  C --> G[7 Empryo, DoSkills and GAP]
```

**Goal:** one look, one review command (`muse open`), and feedback kept in the file itself. This joins the new roadmap (M1-M14) with the work already in progress (`rd-p3` to `rd-p8`).

**Now:** every unit is done. The last test, Empryo's desktop app, passed on 1 January 2027.

**Next:** once the board fix from that test is merged, run `gap sync` so the installed `do-muse` copies get it. Until then, feedback typed on the Empryo board is lost; comments on the page work.

**Known fault in Empryo:** cards on the board move only after you press its refresh button.

| Phase | Units | What you get | Status |
| --- | --- | --- | --- |
| 1. Quick fixes | U1-U3 | Readable templates, correct instructions, a safer server | merged |
| 2. One review tool | U4-U11 | Approve in `muse open`, old renderer gone, live page, better comments, works on 4 hosts | merged |
| 3. MCP and recipes | U12-U14 | MCP tools, short skill, PR walkthroughs | merged |
| 4. Live agent | U15-U18 | Agent status, replies in the page, chat, plans that fill in live | merged |
| 5. Reading and versions | U19-U22 | Compare and restore, "changed since you saw it", outline, margin comments | merged |
| 6. Slides and sharing | U23-U26 | Offline, printable slides, layout check, password-protected sharing | merged |
| 7. Installs | U27-U28 | Empryo, DoSkills and GAP | done |

**Your choices (28 Dec):** comments block approval unless switched off. You can approve with open notes. Requested changes come back as JSON, not a handoff file. Versions are restored by command. Shared pages can be encrypted with a password.

**Risks**

- U6 deletes the old renderer and server. It waits until `muse open` can approve.
- `canvas.mdx` goes away in U6: its content moves into the plan, which can then hold every part.
- Three HTML templates go away in U13, replaced by MDX. Slides stay HTML.

Full plan: `docs/plans/2026-12-28-muse-roadmap-plan.md`
