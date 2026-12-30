---
description: Generate an interactive MDX visual implementation plan that is reviewed and approved in the browser, with an agent handoff file
---

# Generate Visual Plan

Create an interactive `do-muse` plan artifact, not a one-off static HTML page.

## Usage

```text
/generate-visual-plan <feature request, plan file, spec file, or RFC>
```

## Workflow

1. Load the `do-muse` skill.
2. Read these references before authoring:
   - resolved `DESIGN.md` (project, then `~/.agents/DESIGN.md`, then `plugins/Muse/DESIGN.md`)
   - `references/interactive-plans.md`
   - `references/mdx-components.md`
3. Research the current repo enough to ground file maps, code snippets, APIs, and edge cases.
4. Write `.agents/visual-plans/<slug>/plan.mdx`. Put `title`, `slug` and `kind: plan` in its frontmatter. Everything goes in this one file.
5. Use the documented parts:
   - `PlanSummary` for the goal and the headline numbers
   - `DecisionMatrix` for a choice between options, `Tabs` for before and after
   - `Mermaid` for diagrams
   - `FileTree` for the files involved, `Code` and `Diff` for evidence
   - `Steps` for the work in order
   - `RiskRegister` for risks and mitigations
   - `Wireframe` for a proposed screen
   - `Ask` for open choices, `Checklist` for what must be verified
   - `Approve` to say what approval starts
6. Resolve `MUSE_SKILL_DIR` as the directory containing the `do-muse` `SKILL.md` you loaded, then check that the plan renders:

```bash
bun "$MUSE_SKILL_DIR/tools/interactive-plan/runtime.mjs" render .agents/visual-plans/<slug>
```

7. Open the review and wait for the result:

```bash
bun "$MUSE_SKILL_DIR/tools/interactive-plan/runtime.mjs" open .agents/visual-plans/<slug> --json
```

8. Read the returned `outcome` and `items`. Only `approved` or `approved_with_notes` means go. Then read `agent-handoff.json` and check that `approvalDigest` is still the SHA-256 of `plan.mdx`.
9. Tell the user the plan path, the static export path, and the handoff path after approval.

## Hard boundaries

- Do not use Agent Native, hosted Plan MCP, hosted databases, or `@agent-native/*` packages.
- Do not add React to the page. Muse uses it only while rendering.
- Use Bun and TypeScript.
- Keep existing static diagram commands working; this command is the interactive plan path.
