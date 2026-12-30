# Visual Recap Quality

A visual recap explains a diff at a higher altitude than raw line review.

## Required shape for non-trivial changes

- Outcome summary.
- `FileTree` with changed files and status.
- `Tabs` with one `Diff` per key file.
- `Table` when an API, schema or data model changed.
- `Wireframe`, or before and after `Tabs`, when rendered UI changed.
- Review notes grouped by Good / Bad / Ugly / Questions.
- `Approve` to acknowledge the recap.

Skip visual recaps for tiny changes that review faster as raw diff unless the user explicitly asks for one.
