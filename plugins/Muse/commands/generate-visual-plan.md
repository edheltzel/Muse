---
description: Write a plan that is reviewed and approved in the browser, with an agent handoff file
---
# Plan

Load the `do-muse` skill, then write an interactive plan for: $@

The input is a feature request, a plan, a spec or an RFC. The result is one MDX file that a person comments on and approves.

## Steps

1. Read `references/interactive-plans.md`.
2. Read enough of the repository to name real files, APIs and edge cases.
3. Write `.agents/visual-plans/<slug>/plan.mdx`. Start from this example and keep only the parts the plan needs:

```mdx
---
title: Retry failed charges
slug: retry-failed-charges
kind: plan
status: review
---

# Retry failed charges

<PlanSummary label="At a glance" items={[{label:"Goal",value:"Recover 60%"},{label:"Files",value:"3"}]}>
Failed charges are tried three more times before support steps in.
</PlanSummary>

## How it works

<Mermaid caption="Path of a failed charge" source={`flowchart LR
  A["Charge fails"] --> B["Retry queue"]
  B --> C["Charge again"]
  C --> D["Support"]`} />

<DecisionMatrix caption="Where to keep the queue" criteria={[{label:"Effort",weight:60},{label:"Safety",weight:40}]} chosen="Database table">
Database table | 5 | 4
Message broker | 2 | 5
</DecisionMatrix>

## Work

<FileTree label="Files that change" entries={[{name:"src",children:[{name:"retry.ts",note:"new"},{name:"charge.ts",note:"queues a failed charge"}]},{name:"tests/retry.test.ts",note:"new"}]} />

<Steps label="Order of work">
<Step title="Queue">Write failed charges to the table.</Step>
<Step title="Retry">Run due charges every hour.</Step>
<Step title="Escalate">Hand over after the last attempt.</Step>
</Steps>

<RiskRegister caption="Risks">
Customer is charged twice | [warn] Medium | [stop] High | One key per attempt
</RiskRegister>

## Decide

<Ask label="Open questions">
rollout | Where do we start? | required | One region; All regions
owner | Who is on call in launch week? | advisory
</Ask>

<Checklist label="Before launch">
rollback | Turning it off was tested | required
</Checklist>

<Approve label="Approve this plan">
Approval starts the work in the order above.
</Approve>
```

4. Run `muse open .agents/visual-plans/<slug> --json` and wait.
5. Act on the result. Only `approved` and `approved_with_notes` mean go. For `changes_requested`, do what each comment's `requiredAction` says. `answer_without_editing` is a question: reply, and leave the plan as it is. For the others, change the plan and say what you did with `muse reply`. Close what is done with `muse resolve`, then open the plan again.
6. After approval, read `agent-handoff.json` and check that `approvalDigest` is still the SHA-256 of `plan.mdx`.

For a long plan, open it early, with `status: draft`. Write the title, the summary and one `<Pending title="..." />` for each section that is still to come, and run `muse open` with `--no-watch`. Then replace each `Pending` with its section, in any order. The page fills in while people read. Set `status: review` and run `muse open` with `--json` once none is left. A plan with a `Pending` cannot be approved.

Ask only what changes the work, and offer the choices you can see. Use `Wireframe` for a proposed screen, and `Tabs` or `Diff` for before and after.
