---
description: Write a walkthrough of a pull request for a reviewer who was not there when it was made
---
# PR walkthrough

Load the `do-muse` skill, then write a walkthrough of the pull request in: $@

The argument is a PR number, a branch or a commit range. With no argument, use the current branch against its merge base.

A walkthrough is a map for the review. It does not approve anything, and it is out of date as soon as the branch changes.

## Steps

1. Read the PR text, `git diff --stat`, the full diff, and the code around each change.
2. Note the head commit. Everything on the page is about that commit.
3. Collect the checks that were really run, with their output. Never write a result you did not see. A check nobody ran belongs under "Checks left to do".
4. Write `.agents/diagrams/pr-<number>/page.mdx`. Keep all eight sections in this order, with these names. Write "None." in a section that has nothing.
   - Every sentence or list item in Problem, Before and after, Architecture and Known limits links to a file that shows it. Links are relative to the page.
   - In "Changed files", put the files that carry the design first. Tests, generated files and docs come last.
   - Show the few hunks that matter with `Diff`. Readers can comment on single lines there.

Start from this example:

```mdx
---
title: "Walkthrough: retries for failed charges"
kind: walkthrough
---

# Walkthrough: retries for failed charges

Made from commit 3f2a9c1. This is a review map, not merge authority. It can be out of date after new commits.

## Problem

- A declined card ended the sale, although most declines pass on a later try. See [charge.ts](../../../src/charge.ts).

## Before and after

- Before, the caller got an error. Now it gets `false` and the charge is queued in [charge.ts](../../../src/charge.ts).
- New: an hourly job in [retry.ts](../../../src/retry.ts) tries three more times.

<Diff file="src/charge.ts" patch={`--- a/src/charge.ts
+++ b/src/charge.ts
@@ -10,3 +10,4 @@
 const paid = await pay(charge);
-if (!paid) throw new Error("declined");
+if (!paid) await queueRetry(charge);
+return paid;
 }`} />

## Changed files

<FileTree label="Changed files, design first" entries={[{name:"src",children:[{name:"retry.ts",note:"new: the job and the queue"},{name:"charge.ts",note:"modified: queues instead of throwing"}]},{name:"tests/retry.test.ts",note:"new"}]} />

## Architecture

- [retry.ts](../../../src/retry.ts) owns the queue. Nothing else writes to it.

<Mermaid caption="Who calls whom" source={`flowchart LR
  A["charge.ts"] -->|declined| B["retry.ts"]
  B -->|last try failed| C["support.ts"]`} />

## Checks already run

- `bun test tests/retry.test.ts`: 6 pass, 0 fail

## Checks left to do

<Checklist label="By hand">
declined | Pay with a card that is declined and look at the message | required
off | Turn retries off and check that the job does nothing | required
</Checklist>

## Known limits

- The limit of four attempts is written in [retry.ts](../../../src/retry.ts) and cannot be configured.

## Open questions

<Ask label="For the reviewer">
support | Should support see the first failure too? | advisory | Yes; No
</Ask>
```

5. Run `muse check .agents/diagrams/pr-<number>/page.mdx` and fix every problem. It finds missing sections, claims without a file, links to files that do not exist, checks without a result, and text that is cut off or too faint. Exit code 2 means Chrome is missing and the layout was not checked: say so.
6. Run `muse open .agents/diagrams/pr-<number>/page.mdx --json` and wait for the reviewer.
