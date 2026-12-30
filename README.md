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

From a checkout, run `plugins/Muse/muse open "Meeting notes.md" --json`. With the package executable on your path, use `muse open <file>`. Open only trusted MDX: it runs locally during rendering.

Select unique plain prose on one line to comment or suggest a replacement. Clear the selection to comment on the document. Feedback, replies and resolutions are written directly into the file. If the file changes elsewhere, reload before submitting. **Done Reviewing** saves optional overall feedback and returns a `review.completed` event. It never approves; if a blocking comment is open, the event says `"outcome": "changes_requested"`.

Every comment has a kind (issue, suggestion, question, nitpick, to do, praise) and blocks approval unless you mark it "Doesn't block". **Approve** opens once nothing blocks and every required question and checklist item is done. It writes `agent-handoff.json` and `agent-handoff.md` next to the plan (`<name>.agent-handoff.*` for other files). The handoff's `approvalDigest` is the SHA-256 of the approved file, so an agent can check with `shasum -a 256 plan.mdx` that nothing changed since.

For a headless session, add `--no-open --print-url`. The private loopback URL goes to stderr, leaving stdout for the event. The session ends on completion or after `--timeout <seconds>` if specified.

## See it locally

Render or serve a folder containing `plan.md` or `plan.mdx`. Poncho is the default: warm paper, ink rules, Inter Tight and JetBrains Mono. No renderer flag is needed. [Design guide](plugins/Muse/design/DESIGN.md).

**Only render or serve trusted MDX.** It runs code with your permissions. Use `.md` for plain Markdown. Interactive plans and recaps retain their review controls, saved state, diagrams and approvals.

This repository includes a complete component-library fixture that acts like a style guide for the interactive plan system.

```bash
vp install
vp run component-explorer:render
vp run component-explorer:serve
```

The serve command prints the review URL. Open the URL it prints: it asks for port 7375, but if that port is busy it picks a free one and prints that instead.

```text
Muse plan review: http://127.0.0.1:7375/
```

The explorer includes every current MDX component, search and family filters, copyable MDX source, a realistic launch-readiness use case, light/dark themes, Mermaid rendering, review questions, checklist state, and an approval gate.

## Quick examples

```text
> draw a diagram of our authentication flow
> /diff-review
> /generate-visual-plan ~/docs/refactor-plan.md
> /generate-visual-recap main...HEAD
> /project-recap --slides
```

Static diagram commands write portable HTML pages. Interactive plan and recap commands write local MDX review folders with persisted state and approval handoff files.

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

Generated HTML pages should land in `.agents/diagrams/`. Interactive visual plans and recaps create local MDX review folders with state, comments, approval controls, and agent handoff files.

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

`gap add` pins this repo and copies `do-muse` into `~/.agents/skills`. Start a new Empryo tab and use the shared request above. Empryo has no slash commands, so the files under `plugins/Muse/commands/` stay reference material. For a small inline visual, Empryo's native `show` tool is the better fit; `do-muse` is for durable pages, decks, and reviews with approval and handoff files.

### Cursor and OpenClaw

- Cursor: use `configs/cursor/muse.mdc` as the project rule.
- OpenClaw: use `configs/openclaw/AGENTS.md` as lightweight project guidance.

## Commands

| Command                 | Human result                                                               |
| ----------------------- | -------------------------------------------------------------------------- |
| `/generate-web-diagram` | A styled HTML diagram for any topic                                        |
| `/generate-visual-plan` | An interactive MDX implementation plan with review state and handoff files |
| `/generate-visual-recap` | A visual recap for a branch, commit, PR, or diff                          |
| `/diff-review`          | A visual code-review page with architecture context                        |
| `/plan-review`          | A plan-vs-codebase review with risks and gaps                              |
| `/project-recap`        | A visual mental-model snapshot for returning to a project                  |

You rarely need the slash commands. On native-skill surfaces (Claude Code, Pi, OMP, Codex, and Empryo) the skill auto-invokes from natural language — ask for a "visual explainer", say "visualize this", "visualize a plan", "make it visual", or "explain this visually", and `do-muse` picks the right treatment on its own. The slash commands are explicit shortcuts on harnesses that support command templates.

The skill also activates proactively when an agent is about to dump a complex table in the terminal: 4+ rows or 3+ columns should become a browser page.

## Interactive plans

Interactive plans are local-first review packets:

```text
.agents/visual-plans/<slug>/
├── plan.mdx
├── canvas.mdx                 optional UI/product canvas
├── visual-explainer.json      manifest
├── plan-state.json            local reviewer state
├── comments.json              local comment threads
├── agent-handoff.json         generated after approval
├── agent-handoff.md           generated after approval
└── dist/
    ├── index.html             interactive review page
    └── static-export.html     portable read-only export
```

The browser page supports:

- persisted reviewer answers,
- checklist state,
- approval and needs-revision controls,
- Mermaid diagrams with zoom/pan/expand,
- light/dark theme toggle,
- static export for sharing without the local bridge.

The review bridge binds to `127.0.0.1` only and prints its real URL (`http://127.0.0.1:<port>/`). With no port argument it picks a free port; if a requested port is busy it falls back to a free one. Every request must carry a loopback `Host` header (`127.0.0.1`, `localhost`, `[::1]` on the server's port); anything else gets 403, which blocks DNS rebinding. Every mutating request must also send `Content-Type: application/json` and an `Origin` header that exactly matches the bridge's loopback origin; a missing, foreign, or opaque (`null`) `Origin` is rejected with 403. CLI clients must set `Origin: http://127.0.0.1:<port>` themselves. `Wireframe` and `StateGallery` bodies are checked against an inert-HTML allowlist when the plan loads: no scripts, embedded documents, event handlers, `data:` or `javascript:` links, or `url()` in styles.

Review mutations and approval publication are atomic against concurrent live `muse` processes: an OS-backed file lock serializes writers, and one pointer replacement publishes a complete state/handoff generation. This is a live-process atomicity guarantee, not crash durability. `muse` does not `fsync` files or directories, so power loss or an OS crash may still lose the latest filesystem writes; the next operation revalidates the surviving generation before using it.

## Component library fixture

Use the checked-in component explorer when you want to inspect the whole component system, filter by purpose, and copy a working MDX example:

```bash
vp run component-explorer:render
vp run component-explorer:serve
```

It covers:

- overview components: `PlanSummary`, `StatusDashboard`,
- planning and diagram components: `DecisionMatrix`, `ArchitectureDiagram`, `ImplementationTimeline`, `RiskRegister`,
- evidence components: `FileMap`, `FileTree`, `AnnotatedCode`, `DiffTabs`, `Tabs`,
- contract components: `ApiSurface`, `DataModel`, `Table`,
- product components: `Wireframe`, `BeforeAfter`, `StateGallery`,
- review controls: `Callout`, `QuestionForm`, `Checklist`, `ApprovalGate`, `CommentAnchor`.

## Development stack

muse uses **Vite+ as the project toolchain** with **Bun as the underlying package manager**.

- `vp install` installs dependencies through Bun because `packageManager` is pinned to `bun@1.3.14`.
- `vp build` runs the Vite+ production build.
- `vp run test` runs the existing Bun test suite.
- `vp run visual-plan:build` builds the interactive plan shell.
- `vp run visual-plan:render <plan-dir>` renders a plan folder.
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
    ├── references/                     design, Mermaid, MDX, state docs
    ├── templates/                      HTML templates
    ├── tools/interactive-plan/         renderer, server, state, handoff code
    └── scripts/share.sh                Vercel share helper
configs/                                harness-specific guidance
tests/fixtures/interactive-plans/       reproducible review-page fixtures
docs/assets/                            README screenshots and visual examples
AGENTS.md                               agent-facing repository guide
```

## Agent reference

Agents should read [`AGENTS.md`](AGENTS.md) before editing this repository. The short version:

- use Vite+ commands (`vp install`, `vp run`, `vp build`),
- keep Bun as the underlying package manager,
- preserve vanilla HTML/CSS/TypeScript boundaries,
- keep React on the server and out of the browser,
- render visual behavior in browser before claiming it works,
- update the component-library fixture when adding or changing components.

## Limitations

- Generated HTML is portable, but auto-opening depends on the harness, browser access, and sandbox rules.
- Mermaid 13.0.0 is inlined into any exported or served plan page that contains a diagram, so diagrams render offline. Pages without a diagram carry no Mermaid bytes. The page keeps a readable source fallback if rendering fails.
- The optional share helper uses Vercel CLI and requires a one-time `vercel login`.
- Visual quality depends on the model following the skill’s design rules; the component-library fixture exists so regressions are easier to see.

## Credits

Borrows ideas from [Anthropic's frontend-design skill](https://github.com/anthropics/skills) and [interface-design](https://github.com/Dammyjay93/interface-design).

## License

MIT
