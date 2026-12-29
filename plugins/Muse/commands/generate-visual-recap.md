---
description: Turn a branch, commit, PR or diff into a recap that people can read and comment on
---
# Recap

Load the `do-muse` skill, then explain the change in: $@

A recap says what changed and why it matters. It goes next to a line-by-line review and does not replace one. Skip it for a change that is quicker to read as a diff, unless the user asks.

## Steps

1. Read `references/recap-quality.md`.
2. Find the change. With no argument, compare the current branch with its merge base on the default branch. Otherwise use the scope rules in `commands/diff-review.md`.
3. Collect the changed files, the key hunks, changes to APIs, data and screens, and anything risky or surprising.
4. Write `.agents/visual-recaps/<slug>/plan.mdx`. Start from this example:

```mdx
---
title: "Recap: retries for failed charges"
slug: retry-recap
kind: recap
---

# Recap: retries for failed charges

<PlanSummary label="Outcome" items={[{label:"Files",value:"3"},{label:"Tests added",value:"6"}]}>
Failed charges now get three more attempts. Nothing changes for a charge that works.
</PlanSummary>

<FileTree label="Changed files" entries={[{name:"src",children:[{name:"retry.ts",note:"new"},{name:"charge.ts",note:"modified"}]},{name:"tests/retry.test.ts",note:"new"}]} />

## Key changes

<Tabs label="Hunks" id="hunks">
<Tab label="charge.ts" id="hunk-charge">
<Diff file="src/charge.ts" patch={`--- a/src/charge.ts
+++ b/src/charge.ts
@@ -10,3 +10,4 @@
 const paid = await pay(charge);
-if (!paid) throw new Error("declined");
+if (!paid) await queueRetry(charge);
+return paid;
 }`} />

The caller no longer sees an error for a declined card.
</Tab>
<Tab label="retry.ts" id="hunk-retry">
Runs due charges every hour, with one key per attempt.
</Tab>
</Tabs>

## Look at this

<RiskRegister caption="Concerns">
Old callers expect an error | [warn] Medium | [warn] Medium | Check the two callers in src/api
</RiskRegister>

<Approve label="Seen">
Approval says you read this recap. It does not approve the merge.
</Approve>
```

5. Run `muse open .agents/visual-recaps/<slug> --json` when someone should answer, or add `--no-watch` when it is only for reading.

For a large change, open the recap early with one `<Pending title="..." />` for each section to come, then replace them one by one.
