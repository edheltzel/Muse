---
description: Make a page with the diagram or table that explains something, and open it in the browser
---
# Page

Load the `do-muse` skill, then make one page for: $@

## Steps

1. Read what the page is about. Collect the facts and where they come from.
2. Choose the one diagram or table that answers the question. Add other parts only when they help.
3. Write `.agents/diagrams/<slug>/page.mdx`. Start from this example:

```mdx
---
title: How a failed charge is retried
---

# How a failed charge is retried

A failed charge is tried **three more times** over a week. After the last attempt a person takes over.

<Mermaid caption="Path of a failed charge" source={`flowchart TD
  A["Charge fails"] --> B["Try again after 1, 3 and 7 days"]
  B --> C{"Paid?"}
  C -->|yes| D["Send receipt"]
  C -->|no| E["Hand to support"]`} />

<Table caption="When each attempt runs" rowHeaders align={["left","left","left"]}>
Attempt | After | Customer hears
1 | 1 day | Nothing
2 | 3 days | Email
3 | 7 days | Email, then support calls
</Table>

<Callout tone="note" title="Not covered">
Refunds take a different path.
</Callout>
```

4. Run `muse open .agents/diagrams/<slug>/page.mdx --no-watch`. Fix what it reports.
