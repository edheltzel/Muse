# Review State

Review state is local JSON, not embedded progress in the plan body.

## Status

- `draft` — authored but not opened for review.
- `in_review` — opened for human review.
- `needs_revision` — reviewer requested changes.
- `approved` — approved and eligible for agent handoff generation.

## Files

- `plan-state.json` stores status, answers, checklist values, and unresolved comment IDs.
- `comments.json` stores anchored comments by stable block ID.
- `agent-handoff.json` and `agent-handoff.md` are generated only when approved.

Once a review has started, these files in the plan folder are links into `.muse-review/current/`, which holds the real data. Read them as usual. Never replace, edit or delete the links: Muse treats a regular file in their place as corruption. Change review data only through the review page. When you copy or archive a plan folder, include `.muse-review/`.

The handoff cannot be generated while blocking comments remain unresolved.
