---
description: Get back into a project - what it is, what happened lately, and what needs care
---
# Project recap

Load the `do-muse` skill, then make a recap of this project for someone who comes back to it.

## Time window

`$1` can be `2w`, `30d` or `3m`. Turn it into git's `--since` ("2 weeks ago"). Without one, use two weeks. Treat any other text as extra context: $@

## Collect

1. **What it is**: README, changelog, package manifest, top-level folders.
2. **What happened**: `git log --stat --since=<window>`. Find the areas with the most change.
3. **Where it stands**: `git status`, unmerged branches, TODO comments in files that changed lately, progress notes and task lists.
4. **Why**: commit messages, plans, decision records, this conversation.
5. **How it is built**: entry points, public API, and the files that change most.

Write down each number, name and claim with the command or the file and line it came from. Check each one. Mark what you cannot verify as uncertain. Use only this list for the page.

## Page

Write `.agents/diagrams/<slug>/page.mdx` with these sections. The diagram is the main thing on the page.

1. What the project is now, in two sentences, with version and stage.
2. A diagram of the parts and what each one does.
3. What happened, grouped by theme and not commit by commit.
4. Decisions from the window: what, why, what else was considered.
5. State: working, in progress, broken, blocked.
6. What to keep in mind: rules that must hold, hidden links between files, common mistakes.
7. Weak spots: recent changes without a reason, complex code without tests. Give each a severity and one concrete fix.
8. Where the work was heading.

Start from this example:

```mdx
---
title: "Project recap: Billing"
---

# Billing, 1 to 14 December

Charges cards and sends receipts for the shop. Version 2.3, in production, two people work on it.

<Mermaid caption="The parts and what they do" source={`flowchart TD
  A["API: takes orders"] --> B["Charge: talks to the card network"]
  B -->|declined| C["Retry: tries again for a week"]
  B --> D["Receipts: sends email"]`} />

<StatusBoard label="State">
Working | 4 parts | [ok] In production
In progress | 1 branch | [info] Refund page
Broken | 1 test | [stop] Time zone in receipts
Blocked | 1 task | [warn] Waits for legal
</StatusBoard>

## What happened

<Timeline label="Last two weeks">
<Event date="2026-12-03" title="Retries" status="done">Failed charges get three more attempts. Recovers about 60%.</Event>
<Event date="2026-12-10" title="Refund page" status="current">The screen works. The API is missing.</Event>
</Timeline>

## Decisions

<Table caption="What was decided" rowHeaders>
Decision | Why | Also considered
A table as the queue | No new service to run | A message broker
</Table>

## Keep in mind

- One key per attempt. Without it a customer pays twice.
- `support.ts` reads the limit from its own copy. Change both.

<RiskRegister caption="Weak spots">
Receipt times have no tests | [stop] High | [warn] Medium | Test one order from each region
</RiskRegister>

## Next

<Steps label="Where this was heading">
<Step title="Refund API" status="current">Follow the draft in docs/refunds.md.</Step>
<Step title="Receipt time zones">Fix the failing test first.</Step>
</Steps>
```

Run `muse open .agents/diagrams/<slug>/page.mdx --no-watch`.
