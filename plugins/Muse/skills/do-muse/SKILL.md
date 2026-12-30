---
name: do-muse
description: Make visual pages that explain systems, code changes, plans, and data, and that people can comment on and approve in the browser. Use when the user asks for a diagram, architecture overview, diff review, plan review, project recap, comparison table, slide deck, a visual explainer, or any visual explanation of technical concepts - including phrasings like "visualize this", "visualize a plan", "make it visual", "show me this visually", or "explain this visually". Also use proactively when you are about to render a complex ASCII table (4+ rows or 3+ columns) - present it as a page instead.
license: MIT
compatibility: Requires Bun and a browser.
metadata:
  author: edheltzel
  version: "0.9.4"
---

# do-muse

Write one MDX file from ready-made parts. Muse renders it, opens it in the browser, and saves what people comment, answer and approve in the same file.

Ask for it the same way on every host: `Use do-muse to <task>`. Host-specific syntax is only in `./references/invocation.md`.

## Choose the output

| The user wants | Make | Recipe |
| --- | --- | --- |
| To understand a system, process, comparison or table | A page | `generate-web-diagram` |
| To agree on work before it is built | A plan with questions, checks and approval | `generate-visual-plan` |
| To see what a branch, commit or PR changed | A recap | `generate-visual-recap` |
| To help someone review a pull request | A walkthrough | `pr-walkthrough` |
| A critical review of a change | A diff review | `diff-review` |
| To know whether a plan fits the code | A plan review | `plan-review` |
| To get back into a project | A project recap | `project-recap` |
| To present to people | Slides, only when they ask for slides | any of these with `--slides` |

When the user names no output, make one page with the diagram or table that answers the question.

`muse recipe <name>` prints a recipe. Without a slash command, read it that way and follow it. Each one has a complete example to start from. `muse part <Name>` prints the props of one part.

When you are about to print a table with four or more rows or three or more columns in the terminal, make a page instead. Say the answer in one sentence in the chat and give the path.

## Steps

1. **Collect facts first.** Read the code, the diff or the plan. Note where each number, name and claim comes from. Mark what you could not verify as uncertain on the page.
2. **Pick the parts.** Read `./references/mdx-components.md` for the list and the writing rules. Read the README of a part before you use it for the first time.
3. **Write the file** to the folder in the table below. Put `title` in the frontmatter.
4. **Open it** and fix every error it reports. Errors name the file, line and column.
5. **Tell the user** the path and the main point in one or two sentences.

| Output | File |
| --- | --- |
| Page, walkthrough, diff review, plan review, project recap | `.agents/diagrams/<slug>/page.mdx` |
| Plan | `.agents/visual-plans/<slug>/plan.mdx` |
| Recap | `.agents/visual-recaps/<slug>/plan.mdx` |
| Slides | `.agents/diagrams/<name>.html` |

## Run Muse

`muse` in these instructions means the command below. `MUSE_SKILL_DIR` is the folder of this file.

```bash
bun "$MUSE_SKILL_DIR/tools/interactive-plan/runtime.mjs"
```

| Command | Use |
| --- | --- |
| `muse open <file> --no-watch` | Show a page that needs no answer. Returns at once. |
| `muse open <file> --json` | Show a page and wait for comments or approval. |
| `muse watch <file> --json` | Continue waiting after a timeout. |
| `muse reply <file> <id> --message "<text>"` | Answer a comment. |
| `muse resolve <file> <id> --note "<text>"` | Close a comment you handled. |
| `muse record <file> --message "<text>"` | Save what the reviewer said outside the page. It cannot approve. |
| `muse report <file> <sequence> done` | Tell the reviewer you finished a round. Also `stopped` and `failed`. |
| `muse render <file>` | Write `dist/static-export.html`, one file that works offline. |
| `muse check <file>` | Find cut-off, overlapping, covered or faint text, and mistakes in a walkthrough. |
| `muse doctor` | Find out why Muse does not start. |

Read `./references/interactive-plans.md` before you wait for a review. It explains the JSON, approval and the handoff file. If the `muse_` MCP tools are available, use them instead.

MDX runs code while it renders. Open only files you wrote or trust. Use `.md` for text from elsewhere.

In Empryo, read `./references/empryo.md`: a plan can also show as a card in the chat and on a board.

If the browser cannot open, run `muse open <file> --no-open` and give the user the printed address.

## Diagrams

Use `Mermaid` for anything with connections: architecture, flow, sequence, state, class, data model. It supports `flowchart`, `sequenceDiagram`, `stateDiagram-v2`, `classDiagram`, `erDiagram` and `xychart-beta`. For other kinds, such as a mind map, draw a `flowchart`.

- Stay under 12 nodes. For more, draw an overview of 5 to 8 nodes and describe each part below it in a `Table` or `Tabs`.
- Prefer `flowchart TD`. Use `LR` for three or four steps in a row.
- Say what a node does, not only its file name. Put labels with special characters in quotes: `A["POST /api"]`.
- Label the arrows when the reader needs to know what moves along them.
- State labels are parsed strictly. If one needs a colon or parentheses, use a `flowchart`.

If the page shows "Diagram unavailable", the source did not parse. Fix it.

## Writing the page

- Start with the point: what the reader should know after ten seconds. Details follow.
- Give the main section the space. Put file lists and logs at the end, short.
- Prefer a part over prose: a table for comparisons, `Steps` for order, `Timeline` for dates, `Stats` for a few numbers, `Callout` for one warning.
- Show 5 to 10 lines of code that carry the idea, never whole files.
- Print every status as a word. Color alone says nothing.
- Use plain headings. No emoji in headings.
- Do not repeat the same card for everything, and do not add numbers just to fill a row.
- Leave out a section that would be empty, unless the recipe asks for it.

## Design

The parts carry the design. Do not write CSS or pick colors and fonts for a page.

Muse takes the primary color from the first `DESIGN.md` it finds: the project folder, then `~/.agents/DESIGN.md`, then `plugins/Muse/DESIGN.md`. Never auto-create `~/.agents/DESIGN.md` and never copy one into a project. The full system is in `plugins/Muse/design/DESIGN.md`.

## Slides

Only when the user passes `--slides` or asks for slides. Slides are the only output written as HTML.

1. Read the resolved `DESIGN.md`, `./references/slide-patterns.md` and `./templates/slide-deck.html`. Read `./references/libraries.md` for diagrams and charts on slides.
2. Collect the facts exactly as the command would for a page.
3. List every section, decision and number in the source and give each one a slide. Add slides instead of cutting content.
4. One slide is one screen, with no scrolling. Type is two to three times larger than on a page. Vary the layout from slide to slide.
5. Write `.agents/diagrams/<name>.html`, give every slide an `id`, keep the `data-muse-inline` places, run `muse inline <file>` to fill them. `muse inline` stops when the deck loads anything from the network.
6. Run `muse check <file> --sheet <name>.png`. Fix every problem at the slide it links to, then look at the sheet. Mark pure decoration with `aria-hidden="true"`. Exit code 2 means Chrome is missing and nothing was checked: tell the user.
7. Open the deck in the browser.

## Share

Publish one HTML file, such as `dist/static-export.html` from `render`.

**Usage:** run the script from the `do-muse` skill directory you loaded. For a skill installed under `~/.agents/skills`:

```bash
bash ~/.agents/skills/do-muse/scripts/share.sh <html-file>
```

From a repository checkout, run `bash ./plugins/Muse/skills/do-muse/scripts/share.sh <html-file>`.

Each share gets its own Vercel project and a public address that needs no sign-in. It stays live until you delete the project. It needs the Vercel CLI (`bun add -g vercel`) and one `vercel login`. Search engines are told not to list it. Share only when the user asks, because anyone with the address can read the page.

For a page that only some people may read, the user sets a password in their own terminal and runs the script there:

```bash
read -rs MUSE_SHARE_PASSWORD && export MUSE_SHARE_PASSWORD
```

The script then encrypts the page before the upload, and the browser asks for the password. Never ask for the password in the chat, and never put it in a command or a file.

## Before you finish

- Does the page answer what the user asked, with every fact checked?
- Does it open without an error, and does every diagram draw?
- Does the first screen say the main point?
