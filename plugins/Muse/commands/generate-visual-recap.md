---
description: Turn a branch, commit, PR, or git diff into an interactive visual recap with diagrams, file maps, annotated diffs, and focused review notes
---

# Visual Recap

Create an interactive `do-muse` recap for work that already exists. This is the reverse of `/generate-visual-plan`: it explains what changed instead of planning what should change.

## Usage

```text
/generate-visual-recap [branch | commit | PR number | range | diff file]
```

Default scope: compare the current branch against its merge base with the default branch.

## Workflow

1. Load the `do-muse` skill.
2. Read:
   - `references/interactive-plans.md`
   - `references/mdx-components.md`
   - `references/recap-quality.md`
   - existing `commands/diff-review.md` for diff-scope conventions
3. Gather diff facts without replacing the raw diff review path:
   - changed file tree
   - key semantic changes
   - API/schema/data model changes
   - UI state changes when applicable
   - risky or surprising changes
4. Write `.agents/visual-recaps/<slug>/plan.mdx`. Put `title`, `slug` and `kind: recap` in its frontmatter.
5. Use the documented parts:
   - `PlanSummary` for the outcome
   - `FileTree` for changed files
   - `Tabs` with one `Diff` each for the key hunks
   - `Table` for API, schema or data model changes
   - `Wireframe` or before and after `Tabs` for UI impact
   - `RiskRegister` for review concerns
   - `Approve` to acknowledge the recap
6. Resolve `MUSE_SKILL_DIR` as the directory containing the `do-muse` `SKILL.md` you loaded, then render and open it:

```bash
bun "$MUSE_SKILL_DIR/tools/interactive-plan/runtime.mjs" render .agents/visual-recaps/<slug>
bun "$MUSE_SKILL_DIR/tools/interactive-plan/runtime.mjs" open .agents/visual-recaps/<slug> --json
```

`open` waits until the reader is done and prints their comments as JSON.

## When to skip

Skip the recap for tiny diffs that are faster to review directly unless the user explicitly asks for a visual recap.

## Boundaries

- No Agent Native or hosted Plan MCP connector.
- No React in the page. Muse uses it only while rendering.
- The recap is a companion to raw diff review, not a replacement for line-level review when code correctness matters.
