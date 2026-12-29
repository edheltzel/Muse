---
description: Check a plan against the code - what fits, what is wrong, what is missing
---
# Plan review

Load the `do-muse` skill, then review the plan in: $@

This checks an existing plan. To write a new one for approval, use `generate-visual-plan`.

## Steps

1. Read the plan and the code and docs it touches.
2. Check every claim: does the file, function, table or setting exist, and does it work as the plan says? Note the file and line.
3. Look for what the plan leaves out: callers, data that already exists, failure cases, tests, rollback.
4. Write `.agents/diagrams/<slug>/page.mdx`. Start from this example:

```mdx
---
title: "Plan review: retry failed charges"
---

# Plan review: retry failed charges

The approach fits the code. **Two things must change first**: the plan edits a file that moved, and it does not say how to turn retries off.

<Table caption="Claims checked against the code" rowHeaders>
The plan says | The code says | Result
charge.ts throws on a declined card | src/pay/charge.ts:12 | [ok] Right
The table retry_queue exists | No such table in db/schema.sql | [stop] Wrong
Support gets an email | src/support.ts:30 posts to chat | [warn] Outdated
</Table>

## What is missing

<RiskRegister caption="Gaps">
No way to turn it off | [warn] Medium | [stop] High | Add a setting and test it
Two other callers expect an error | [stop] High | [warn] Medium | Change src/api/orders.ts too
</RiskRegister>

## Change the plan like this

<Steps label="Recommended changes">
<Step title="Add the table">Put the migration before the first step.</Step>
<Step title="Add an off switch">One setting, read on every run.</Step>
</Steps>
```

5. Run `muse open .agents/diagrams/<slug>/page.mdx --no-watch`.
6. If a person has to decide something, offer to turn the plan into one with `generate-visual-plan`.
