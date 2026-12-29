```
███╗   ███╗██╗   ██╗███████╗███████╗
████╗ ████║██║   ██║██╔════╝██╔════╝
██╔████╔██║██║   ██║███████╗█████╗
██║╚██╔╝██║██║   ██║╚════██║██╔══╝
██║ ╚═╝ ██║╚██████╔╝███████║███████╗
╚═╝     ╚═╝ ╚═════╝ ╚══════╝╚══════╝
```

# muse

> [!NOTE]
> Big thanks to [nicobailon/visual-explainer](https://github.com/nicobailon/visual-explainer) for the original idea and work. muse is a heavily modified fork of it, and uses the Poncho design system (see `docs/plans/2026-12-14-muse-revival-scope.md`).
>
> The review format in `plugins/Muse/vendor/rfm` is [Roughdraft Flavored Markdown](https://github.com/Lex-Inc/roughdraft) 0.2, copyright (c) 2026 Nathan Baschez, used under the MIT licence (`plugins/Muse/vendor/rfm/LICENSE`).

**Turn dense agent output into beautiful browser-native pages people can actually understand.**

muse is an agent skill for diagrams, visual plans, diff reviews, project recaps, slide decks, and approval-aware MDX review pages. It is built for humans first: open the page, scan the structure, interact with the review controls, and hand an agent the resulting machine-readable context when you approve.

![muse component library screenshot](docs/assets/component-library-showcase.png)

## What it makes

- **Architecture diagrams** with real Mermaid rendering, zoom, pan, and expand controls.
- **Visual implementation plans** with questions, checklists, comments, approval state, and `agent-handoff.*` files.
- **Visual recaps** for branches, commits, PRs, and diffs.
- **Diff and plan reviews** that are easier to scan than terminal walls of text.
- **Slide decks** when a walkthrough needs presentation pacing instead of a scrollable page.
- **Component-library demos** that show every supported MDX block in one place.

## Review one file

From a checkout, run `plugins/Muse/muse open "Meeting notes.md" --json`. With the package executable on your path, use `muse open <file or folder>`. Open only trusted MDX: it runs locally during rendering.

Select any text to comment on it or suggest a replacement; bold text, links, several lines and table cells work too. In a diagram, click a part or press **Comment**; zoom with Ctrl and the wheel, a pinch, or `+` and `-`, and double-click to fit. In code and diffs, select one or more lines. If the text a comment was about changes, the comment says so; if it is gone, the comment moves to an Unplaced list. With a keyboard, press **Choose a passage**, move with the arrow keys and press Enter. The form below the document comments on all of it. Closing with unsent text asks first. Feedback, replies and resolutions are written directly into the file. The page follows the file: when an agent or editor changes it, the changed blocks update in place and your unsent text stays. **Done Reviewing** saves optional overall feedback and returns a `review.completed` event. The page stays open and shows whether an agent took the feedback and finished it. On a wide screen comments stand beside their text; **n** and **p** go to the next and previous one, and sections fold. Mark a section as seen, and the page says when it changes. Tables copy as Markdown or as a picture. Links to files in your repository open beside the page. **Versions** compares any two saved versions. **Chat** talks to a waiting agent; it is not saved in the document. It never approves; if a blocking comment is open, the event says `"outcome": "changes_requested"`.

Every comment has a kind (issue, suggestion, question, nitpick, to do, praise) and blocks approval unless you mark it "Doesn't block". **Approve** opens once nothing blocks and every required question and checklist item is done. It writes `agent-handoff.json` and `agent-handoff.md` next to the plan (`<name>.agent-handoff.*` for other files). The handoff's `approvalDigest` is the SHA-256 of the approved file, so an agent can check with `shasum -a 256 plan.mdx` that nothing changed since.

For a headless session, add `--no-open`. The private loopback URL goes to stderr, leaving stdout for the event. With `--timeout <seconds>` the wait ends but the page stays open; `muse watch <file>` continues it.

| Command | What it does |
| --- | --- |
| `muse watch <file>` | Waits for the next feedback |
| `muse reply <file> <id> --message <text>` | Answers a comment; an open page shows it |
| `muse resolve <file> <id>` | Marks a comment as resolved |
| `muse record <file> --message <text>` | Saves feedback someone gave outside the page. `--question <ref>` (from `muse show-view`) saves it as an answer. It cannot approve |
| `muse say <file> --message <text>` | Writes to the reader in the page's chat |
| `muse report <file> <number> done` | Tells the reviewer the feedback is handled; also `stopped` and `failed` |
| `muse checkpoint <file> --summary <text>` | Saves a version. Sending and approving a review save one too |
| `muse versions <file>`, `muse restore <file> <number>` | Lists versions; puts one back after saving the current text |
| `muse check <file>` | Opens a page or slide deck in your Chrome and reports text that is cut off, overlapping, covered or too faint. `--sheet <file.png>` saves a picture of all slides. A PR walkthrough is also checked for missing sections, claims without a file and checks without a result |
| `muse start`, `muse status`, `muse stop` | The background server. It ends itself after 30 unused minutes |
| `muse recipe [name]`, `muse part [Name]` | Prints how to write a kind of page, or the props of one part |
| `muse doctor` | Checks Bun, the plugin files, the server and the browser |

All of them take `--json`.

`muse mcp` offers the same review loop as MCP tools: open a document, wait for feedback, read comments, reply, resolve and render. Add it to a host that uses MCP:

```json
{ "mcpServers": { "muse": { "command": "/path/to/plugins/Muse/muse", "args": ["mcp"] } } }
```

## See it locally

Render or serve a folder containing `plan.md` or `plan.mdx`. Poncho is the default: warm paper, ink rules, Inter Tight and JetBrains Mono. No renderer flag is needed. [Design guide](plugins/Muse/design/DESIGN.md).

**Only render or serve trusted MDX.** It runs code with your permissions. Use `.md` for plain Markdown. 
The component explorer shows every document part with a live example, search, filters and MDX you can copy:

```bash
vp install
vp run component-explorer:serve
vp run component-explorer:render
```

`serve` prints a private address on port 7375. Open it in a browser. It shows a temporary copy, so you can try comments, questions, the checklist and approval without changing the repository. `render` writes `dist/component-explorer.html`, one file that works offline.

## Quick examples

```text
> draw a diagram of our authentication flow
> /diff-review
> /generate-visual-plan ~/docs/refactor-plan.md
> /generate-visual-recap main...HEAD
> /project-recap --slides
> /pr-walkthrough #42
```

Every command writes one MDX file and opens it in the browser, where you can comment, answer and approve. `muse render <file>` turns it into one HTML file that works offline. Slides are written as HTML.

## Why this exists

Agents are good at structure but bad at presentation by default. Ask for a diagram and you usually get ASCII boxes. Ask for a comparison and you get a pipe table that wraps in the terminal. Ask for a plan and you get prose that nobody wants to review line by line.

muse turns that same information into a web page:

1. the agent gathers the facts,
2. the skill picks the right visual treatment,
3. the result opens in a browser,
4. the human reviews visually,
5. interactive plans can produce an agent-readable handoff after approval.

## Install

This section gives you one working path for each supported agent surface. After installing, start a fresh agent session and use the same request everywhere:

```text
Use do-muse to <task>.
```

The unavoidable host-native explicit fallbacks and their reasons live in one place: [Invoking do-muse](plugins/Muse/skills/do-muse/references/invocation.md).

### Claude Code

Install from the Claude Code plugin marketplace:

```shell
/plugin marketplace add edheltzel/Muse
/plugin install muse@muse-marketplace
```

You should see Claude Code report that the `muse` plugin installed successfully.

Start a fresh Claude Code session after installation. Use the shared request above; see the canonical invocation reference for Claude's namespaced fallbacks.

### Pi

Install the package from GitHub:

```bash
pi install git:github.com/edheltzel/Muse
```

You should see Pi install the package and register the skill plus command templates. Start a fresh Pi session, then use the shared request above.

For local development, install from a checkout instead:

```bash
git clone --depth 1 https://github.com/edheltzel/Muse.git
pi install ./Muse
```

The package manifest advertises the canonical skill and command templates:

```json
"pi": {
  "skills": ["./plugins/Muse"],
  "prompts": ["./plugins/Muse/commands"]
}
```

### OMP

Install directly from GitHub with OMP:

```bash
omp install github:edheltzel/Muse
```

For project-scoped installs, use `--scope project` with a marketplace install (git installs are always user-scoped):

```bash
omp install --scope project muse@muse-marketplace
```

For local development, install from the repo root of a checkout (local installs need the root `package.json` manifest, so `omp install ./plugins/Muse` does not work):

```bash
git clone --depth 1 https://github.com/edheltzel/Muse.git
cd Muse
omp install .
```

You can also install through the bundled marketplace catalog (local marketplace sources need a `./` prefix or an
[… 295 chars omitted …]
e.

Pages land in `.agents/diagrams/<slug>/`, plans in `.agents/visual-plans/<slug>/` and recaps in `.agents/visual-recaps/<slug>/`. Comments and answers are saved in the MDX file itself.

Hosted-page publishing is optional and separate from Muse's command templates.

### Codex and ChatGPT

muse ships a native Codex plugin manifest. Add the bundled marketplace from Codex CLI:

```bash
codex plugin marketplace add edheltzel/Muse
codex plugin add muse@muse-marketplace
codex plugin marketplace list
```

Codex installs the plugin into its local cache; the same marketplace is also available in the ChatGPT desktop app's plugin directory. Start a new Codex task and use the shared request above. Codex can also activate `do-muse` implicitly from the skill description.

For a direct Codex CLI user-skill install without the plugin marketplace:

```bash
git clone --depth 1 https://github.com/edheltzel/Muse.git /tmp/Muse
mkdir -p ~/.agents/skills
cp -R /tmp/Muse/plugins/Muse/skills/do-muse ~/.agents/skills/do-muse
rm -rf /tmp/Muse
```

Codex scans `~/.agents/skills` for user skills. The older `~/.codex/skills` and `~/.codex/prompts` copy paths are not used; explicit fallback syntax remains centralized in the invocation reference.

### Empryo

Empryo reads user skills from `~/.agents/skills`, which is where GAP installs them. Add Muse as a GAP utility and sync:

```bash
gap add edheltzel/Muse
gap sync
```

`gap add` pins this repo and copies `do-muse` into `~/.agents/skills`. Start a new Empryo tab and use the shared request above. Empryo has no slash commands, so the files under `plugins/Muse/commands/` stay reference material. For a small inline visual, Empryo's native `show` tool is the better fit; `do-muse` is for durable pages, decks, and reviews with approval and handoff files. A plan can also show as a card in the chat, open in the browser panel, and appear on a canvas board of all plans by status. Ask `Use do-muse to add the board of plans`.

### Cursor and OpenClaw

- Cursor: use `configs/cursor/muse.mdc` as the project rule.
- OpenClaw: use `configs/openclaw/AGENTS.md` as lightweight project guidance.

## Commands

| Command                 | Human result                                                               |
| ----------------------- | -------------------------------------------------------------------------- |
| `/generate-web-diagram` | A page with the diagram or table that explains a topic                     |
| `/generate-visual-plan` | An interactive MDX implementation plan with review state and handoff files |
| `/generate-visual-recap` | A visual recap for a branch, commit, PR, or diff                          |
| `/pr-walkthrough`       | A map of a pull request for a reviewer who was not there                   |
| `/diff-review`          | A visual code-review page with architecture context                        |
| `/plan-review`          | A plan-vs-codebase review with risks and gaps                              |
| `/project-recap`        | A visual mental-model snapshot for returning to a project                  |

You rarely need the slash commands. On native-skill surfaces (Claude Code, Pi, OMP, Codex, and Empryo) the skill auto-invokes from natural language — ask for a "visual explainer", say "visualize this", "visualize a plan", "make it visual", or "explain this visually", and `do-muse` picks the right treatment on its own. The slash commands are explicit shortcuts on harnesses that support command templates.

The skill also activates proactively when an agent is about to dump a complex table in the terminal: 4+ rows or 3+ columns should become a browser page.

## Interactive plans

A plan is one MDX file. Comments, answers and ticks are saved in it, so the file is the whole record:

```text
.agents/visual-plans/<slug>/
├── plan.mdx                   the plan and its review
├── agent-handoff.json         written after approval
├── agent-handoff.md           written after approval
└── dist/
    ├── index.html             rendered page
    └── static-export.html     one read-only file that works offline
```

Open it with `muse open .agents/visual-plans/<slug>`. Any part can sit next to any other: summaries, decisions, diagrams, diffs, wireframes, questions, checklists and approval.

Plans written for older Muse versions need a small edit. `canvas.mdx`, `visual-explainer.json` and the old part names stop the render with a message that says what to write instead.

The review server listens on `127.0.0.1` only, at a private address that changes every time. Requests with another `Host` header are refused, and saving also needs the page's own `Origin`. Two reviewers cannot overwrite each other: a save on a changed file is refused. Saves are atomic between running `muse` processes, but `muse` does not force data to disk, so a power cut can still lose the last save. `Wireframe` accepts only inert HTML, with no scripts and no embedded pages.

## Development stack

muse uses **Vite+ as the project toolchain** with **Bun as the underlying package manager**.

- `vp install` installs dependencies through Bun because `packageManager` is pinned to `bun@1.3.14`.
- `vp run test` runs the existing Bun test suite.
- `vp run visual-plan:build` rebuilds the installed-plugin runtime.
- `vp run visual-plan:render <plan-dir>` renders a plan.
- `vp run visual-plan:serve <plan-dir> [port]` serves a local review page.

```bash
vp install
vp run test
vp run visual-plan:build
```

Use `vp add`, `vp remove`, and `vp install` for dependency management. Do not use `npm`, `npx`, `pnpm`, or `yarn` in this repo.

## Project layout

```text
.claude-plugin/                         marketplace metadata
plugins/Muse/
├── DESIGN.md                           shipped default visual tokens
├── .claude-plugin/                     plugin manifest
├── commands/                           command prompts
└── skills/do-muse/
    ├── SKILL.md                        skill instructions
    ├── references/                     parts, review and slide docs
    ├── templates/                      the slide deck template
    ├── tools/interactive-plan/         renderer, review server, handoff code
    └── scripts/share.sh                Vercel share helper, with an optional password
configs/                                harness-specific guidance
tests/fixtures/interactive-plans/       reproducible review-page fixtures
docs/assets/                            README screenshots and visual examples
AGENTS.md                               agent-facing repository guide
```

## Agent reference

Agents should read [`AGENTS.md`](AGENTS.md) before editing this repository. The short version:

- use Vite+ commands (`vp install`, `vp run`),
- keep Bun as the underlying package manager,
- preserve vanilla HTML/CSS/TypeScript boundaries,
- keep React on the server and out of the browser,
- render visual behavior in browser before claiming it works,
- run `vp run registry:gen` when adding or changing components.

## Limitations

- Generated HTML is portable, but auto-opening depends on the harness, browser access, and sandbox rules.
- `Mermaid` diagrams are drawn while rendering, so pages work offline and carry no diagram library. Syntax the renderer does not support shows the diagram source instead. A slide deck carries its own copy of Mermaid and the fonts, about 3 MB, so it works offline too.
- The optional share helper uses Vercel CLI and requires a one-time `vercel login`. Shared pages are kept out of search engines. With `MUSE_SHARE_PASSWORD` set, the page is encrypted before the upload and the browser asks for the password.
- Visual quality depends on the model following the skill’s design rules; the component-library fixture exists so regressions are easier to see.

## Credits

Borrows ideas from [Anthropic's frontend-design skill](https://github.com/anthropics/skills) and [interface-design](https://github.com/Dammyjay93/interface-design).

## License

MIT
