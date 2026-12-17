---
version: beta
name: Muse default (Poncho)
description: Poncho is Muse's look. Warm paper, ink lines, one orange accent, Inter Tight for words and JetBrains Mono for data. Muse-shipped default when no project or global DESIGN.md exists.
colors:
  primary: "#e94e1b"
  page: "#f3f1ea"
  ink: "#121210"
  muted: "#6d6a60"
  line: "#d8d4c8"
  edge: "#b9b4a5"
  surface: "#faf9f4"
  panel: "#fffefa"
  accent: "#e94e1b"
  ok: "#1f7a3d"
  warn: "#9a5b00"
  info: "#1d5fbf"
  stop: "#b42318"
  dark-page: "#0d0d0c"
  dark-ink: "#eceadf"
  dark-muted: "#8f8c82"
  dark-line: "#2a2926"
  dark-surface: "#141413"
  dark-accent: "#ff7043"
typography:
  words: "Inter Tight"
  data: "JetBrains Mono"
---

# Muse default design: Poncho

Muse pages use [Poncho](https://github.com/edheltzel/Poncho). The full design system (principles, tokens, type, layout, components, motion, accessibility and the Muse skin) is in [`design/DESIGN.md`](design/DESIGN.md). The pattern code Muse renders with is the copy in [`design/patterns/`](design/patterns/README.md); `design/poncho-source.json` records which Poncho commit it came from.

This file is the shipped fallback that Muse resolves when the project has no `DESIGN.md` and `~/.agents/DESIGN.md` does not exist. Its frontmatter carries the Poncho tokens as hex values, because Mermaid and older tools need hex; `colors.primary` is the one accent a project may override.

## In short

| Item | Light | Dark |
| --- | --- | --- |
| Page | `#f3f1ea` | `#0d0d0c` |
| Ink | `#121210` | `#eceadf` |
| Muted | `#6d6a60` | `#8f8c82` |
| Lines | `#d8d4c8` | `#2a2926` |
| Accent (one per page) | `#e94e1b` | `#ff7043` |
| Status ok, warn, info, stop | `#1f7a3d`, `#9a5b00`, `#1d5fbf`, `#b42318` | `#5fd38a`, `#f5c542`, `#7fb2ff`, `#f97066` |

- Words: Inter Tight. Data, code and numbers: JetBrains Mono with tabular figures. Both ship with Muse pages as local font files.
- Shapes: 2 px corners, 1 px lines, no shadows, no gradients, no blur.
- Status is never colour alone: every chip prints its word and has its own glyph.
- Light and dark both follow `prefers-color-scheme`; the toggle remembers the choice.

## Do and don't

- Do keep one accent per page. Use status tones only for status.
- Do use semantic HTML tables for data and keep Mermaid zoom, pan and expand controls.
- Don't add gradients, glow, neon, purple or pink palettes, or decorative backgrounds.
- Don't copy this file into a project or into `~/.agents/`; Muse never creates them.
