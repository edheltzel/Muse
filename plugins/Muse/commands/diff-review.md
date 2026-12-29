---
description: Review a change in depth on one page - before and after, code review findings, and the reasons behind it
---
# Diff review

Load the `do-muse` skill, then review the change in: $@

## Scope

- Branch name (`main`): working tree against that branch
- Commit hash: that commit (`git show <hash>`)
- `HEAD`: uncommitted changes (`git diff` and `git diff --staged`)
- PR number (`#42`): `gh pr diff 42`
- Range (`abc123..def456`): between the two commits
- Nothing: against the default branch

## Collect

- `git diff --stat` and `git diff --name-status` for the files. Count source and tests apart.
- Every changed file in full, and the code around it that you need to judge behavior.
- New exported functions, types, commands, settings and events.
- Whether the changelog, README or docs need a change.
- The reasons: this conversation, commit messages, the PR text, and plan files.

Write down each number, name and claim with the command or the file and line it came from. Check each one against the code. Mark what you cannot verify as uncertain. Use only this list for the page.

## Page

Write `.agents/diagrams/<slug>/page.mdx` with these sections in this order. The first three get the most space.

1. **Summary**: why the change exists, what the idea was, then its size.
2. **Numbers**: lines, files, tests, and whether the changelog and docs are up to date, as words.
3. **Structure**: a diagram of the parts now. Say what is new.
4. **Before and after**: `Tabs` or a table for each area that changed. A sequence or state diagram for a new flow.
5. **Review**: findings as Good, Bad, Ugly and Questions, each with file and line. Bad is a bug or a regression. Ugly works now but will cost later. Write "None found" for an empty group.
6. **Decisions**: what was chosen, why, what was rejected, and how sure you are: High (someone said so), Medium (read from the code) or Low (not recoverable, so it should be written down before merging).
7. **For later**: rules the code relies on that nothing enforces, links between files that imports do not show, surprises, and follow-up work.
8. **Files**: every file, marked new, modified or deleted.

Start from this example:

```mdx
---
title: "Review: retries for failed charges"
---

# Review: retries for failed charges

A declined card used to end the sale. This change treats it as "try again later", which is what most declines are. It adds one table and an hourly job.

<StatusBoard label="Size and upkeep">
Lines | +214 / -31 | [info] 3 files
Tests | +6 | [ok] Added
Changelog | - | [stop] Missing
</StatusBoard>

## Structure

<Mermaid caption="Parts after the change" source={`flowchart TD
  A["charge.ts"] -->|declined| B["retry.ts, new"]
  B --> C[("retry_queue, new")]
  B -->|last try failed| D["support.ts"]`} />

## Before and after

<Table caption="A declined card" rowHeaders>
Question | Before | After
What the caller gets | An error | false
What the customer sees | "Payment failed" | "We will try again"
</Table>

## Review

<Table caption="Findings" rowHeaders>
Kind | Finding | Where
Good | One key per attempt prevents double charges | src/retry.ts:18
Bad | The job never stops on a deleted customer | src/retry.ts:41
Ugly | The limit of 4 is written in two files | src/retry.ts:9, src/support.ts:22
Questions | Should support see the first failure too? | src/support.ts:30
</Table>

## Decisions

<Table caption="Why it is built this way" rowHeaders>
Decision | Reason | Rejected | Confidence
A table as the queue | No new service to run | A message broker | High, from the PR text
Hourly job | Card networks update slowly | A timer per charge | Medium, inferred
</Table>

## For later

<Callout tone="warn" title="Not enforced by a test">
`queueRetry` must run before the order is closed, or the charge is lost.
</Callout>

<FileTree label="Files" entries={[{name:"src",children:[{name:"retry.ts",note:"new"},{name:"charge.ts",note:"modified"},{name:"support.ts",note:"modified"}]}]} />
```

Run `muse open .agents/diagrams/<slug>/page.mdx --no-watch`. If the user wants to answer the questions on the page, run it with `--json` and wait.
