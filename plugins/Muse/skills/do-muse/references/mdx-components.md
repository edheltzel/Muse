# MDX Components

Poncho is the default for render and serve. For document components, see the [generated showcase](../../../components/showcase.generated.mdx). The older recipes below use the interactive plan renderer with the same Poncho tokens. Keep them in separate plans from document components.

## Document component index

<!-- registry:start -->
| Component and props | Use |
| --- | --- |
| [Approve](../../../components/Approve/README.md) | States what approval of the document means. |
| [Ask](../../../components/Ask/README.md) | Questions for the reviewer, answered in the page and saved in the file. |
| [Callout](../../../components/Callout/README.md) | A note set apart from the text, with its tone word printed. |
| [Chart](../../../components/Chart/README.md) | A bar or line chart with an accessible description and a data table. |
| [Checklist](../../../components/Checklist/README.md) | Items the reviewer ticks off in the page, saved in the file. |
| [Code](../../../components/Code/README.md) | A code listing with its file name and language, and highlighted lines. |
| [DecisionMatrix](../../../components/DecisionMatrix/README.md) | A weighted comparison with an explicit choice. |
| [Diff](../../../components/Diff/README.md) | A unified diff with added and removed lines marked by sign and by ins and del. |
| [Event](../../../components/Event/README.md) | One dated item inside Timeline: done, current or todo. |
| [Figure](../../../components/Figure/README.md) | A picture or diagram with a numbered caption below it. |
| [FileTree](../../../components/FileTree/README.md) | A folder tree with notes; folders are marked in text by a trailing slash. |
| [Mermaid](../../../components/Mermaid/README.md) | An offline diagram with source, zoom, pan and expand controls. |
| [PlanSummary](../../../components/PlanSummary/README.md) | Headline figures with a short explanation. |
| [RiskRegister](../../../components/RiskRegister/README.md) | Risks with likelihood, impact and mitigation. |
| [Stat](../../../components/Stat/README.md) | One number inside Stats, with an optional tone, status word and trend. |
| [Stats](../../../components/Stats/README.md) | A row of headline numbers in ink-lined cells. |
| [StatusBoard](../../../components/StatusBoard/README.md) | A row of headline numbers, each with an optional status chip and note. |
| [StatusChip](../../../components/StatusChip/README.md) | A status word with its own glyph and tone; colour is never the only signal. |
| [Step](../../../components/Step/README.md) | One step inside Steps: done, current or todo. |
| [Steps](../../../components/Steps/README.md) | An ordered list of work with each step's status printed. |
| [Tab](../../../components/Tab/README.md) | One labelled panel inside Tabs. |
| [Table](../../../components/Table/README.md) | A captioned data table; write it as pipe rows or as columns and rows props. |
| [Tabs](../../../components/Tabs/README.md) | Alternative views of one thing; every panel shows without JavaScript. |
| [Timeline](../../../components/Timeline/README.md) | A dated sequence of events with printed status labels. |
| [Wireframe](../../../components/Wireframe/README.md) | A non-interactive HTML mockup with a descriptive caption. |
<!-- registry:end -->

## Document recipes and offline diagrams

Use [PlanSummary](../../../components/PlanSummary/README.md) with a label and StatusBoard items. For [DecisionMatrix](../../../components/DecisionMatrix/README.md) and [RiskRegister](../../../components/RiskRegister/README.md), use a caption and pipe rows without headers. The older title-based forms below still use the review bridge.

```mdx
<DecisionMatrix caption="Delivery options" criteria={[{label:"Speed",weight:60},{label:"Cost",weight:40}]} chosen="Rail">
Rail | 4 | 5
Road | 5 | 2
</DecisionMatrix>

<RiskRegister caption="Delivery risks">
Delay | [warn] Medium | [stop] High | Reserve a backup route
Damage | [ok] Low | [warn] Medium | Inspect on arrival
</RiskRegister>

<PlanSummary label="Delivery plan" items={[{label:"Parcels",value:"120"},{label:"Arrival",value:"Friday"}]}>
Ship by **rail** and reserve a fallback route.
</PlanSummary>
```

[Mermaid](../../../components/Mermaid/README.md) builds SVG images offline. Unsupported syntax displays the original source instead. Zoom, drag to pan, and expand are optional enhancements.

```mdx
<Mermaid caption="From draft to approval" source={`flowchart LR
  A[Draft] --> B[Review]
  B --> C[Approve]`} />
```

[Wireframe](../../../components/Wireframe/README.md) takes a descriptive `caption` and an `html` string. It validates the fragment against the shared allowlist and renders an inert preview. Do not rely on inline styles.

## Charts and dated events

Use [Chart](../../../components/Chart/README.md) for a bar or line chart. Each series names a numeric key in every row. Supply a takeaway in `summary`. The chart includes a caption and an expandable data table. Use [Timeline](../../../components/Timeline/README.md) with [Event](../../../components/Event/README.md) for dated work, or Steps for an undated sequence.

```mdx
<Chart kind="bar" title="Retries by day" summary="Retries fell from 12 on Monday to 4 on Tuesday." x="day" series={[{key:"retries",label:"Retries"}]} data={[{day:"Monday",retries:12},{day:"Tuesday",retries:4}]} />

<Timeline label="Retry rollout">
<Event date="2026-12-14" title="Canary" status="done">Enabled retries for one region.</Event>
<Event date="2026-12-16" title="Expansion" status="current">Watch the queue.</Event>
</Timeline>
```

## Questions, checklist and approval in a document

Give [Ask](../../../components/Ask/README.md), [Checklist](../../../components/Checklist/README.md) and [Approve](../../../components/Approve/README.md) a `label` to use them next to any document component. `muse open` saves answers and ticks in the file, and approval waits for every `required` one. Without a `label` they are the older forms described below.

```mdx
<Ask label="Open questions">
rollout | Which rollout do we use? | required | One region first; All regions at once
owner | Who is on call for launch week? | advisory
</Ask>

<Checklist label="Before launch">
rehearsed | Rollback was rehearsed | required
</Checklist>
```

## Review components

- `ApprovalGate` — approve/needs-revision controls and handoff generation.
- `QuestionForm` — reviewer decisions with persisted answers.
- `Checklist` — review checklist state.
- `CommentAnchor` — button target for idempotent, anchored reviewer feedback.
- `Callout` — decision, warning, note, and risk callouts.

### Readiness fields

With an `id` and `title` instead of a `label`, `Ask` and `Approve` are short names for `QuestionForm` and `ApprovalGate`. Use them with `Checklist` on the review route. Serve the plan to save answers and publish handoffs.

Each `QuestionForm` line uses `id | prompt | mode | policy`; omitting the fourth field makes the question advisory. Each `Checklist` line uses `id | label | policy`; omitting the third field makes the item advisory. `policy` is exactly `required` or `advisory`.

```mdx
<QuestionForm id="questions" title="Open Questions">
runtime | Which runtime should this plan use? | freeform | required
notes | Any additional context? | freeform | advisory
owner | Who owns implementation? | freeform
</QuestionForm>

<Checklist id="checks" title="Verification">
schema | Schema validates | required
render | HTML renders | advisory
copy | Copy reviewed
</Checklist>
```

Readiness item IDs must be nonblank and unique across `plan.mdx` and `canvas.mdx`. Required questions need a nonblank scalar answer or at least one nonblank string in an array answer; required checklist items must be `true`. Advisory and omitted-policy items never gate approval.

Interactive and static renderers show each policy as visible `Required` or `Advisory` text and expose the normalized value on the item through `data-readiness-policy`. The persisted review state and backend readiness validator remain authoritative.

### Review-state persistence

The local bridge publishes immutable review bundles beneath `.muse-review/bundles/` and commits a complete generation by atomically replacing `.muse-review/current`. The root `plan-state.json`, `comments.json`, `agent-handoff.json`, and `agent-handoff.md` paths are compatibility links installed during the first locked migration. Existing regular files are validated and ingested before replacement; after initialization, a regular file at any compatibility path is treated as corruption and is preserved rather than silently replaced.

`POST /api/state` accepts only an object patch. `answers` must be an object whose values are strings or string arrays, and `checklist` must be an object whose values are booleans. Approval status, reviewer, and approval timestamps can be written only through `POST /api/approve`.

## Visual explanation components

- `PlanSummary` — hero summary with goal, scope, audience, and status.
- `StatusDashboard` — KPI/status cards.
- `DecisionMatrix` — decision/rationale/status table.
- `ArchitectureDiagram` — Mermaid diagram with named zoom/expand controls, Ctrl/Command-scroll zoom, and a focusable, arrow-key-pannable viewport.
- `ImplementationTimeline` — ordered implementation units.
- `RiskRegister` — risk/mitigation/severity table.

## Implementation evidence components

- `FileMap` / `FileTree` — repo-relative file footprints.
- `AnnotatedCode` — focused code with file header.
- `DiffTabs` — file-specific changes grouped into labeled panels.
- `Tabs` — code-styled labeled panels for related evidence.
- `ApiSurface` — API/command/route contract table; the first pipe-separated row defines column headers.
- `DataModel` — schema/entity table; the first pipe-separated row defines column headers.
- `Table` — generic data table; the first pipe-separated row defines column headers.

Generic tables may be empty or contain only a header row. Every body row must have the same number of pipe-separated cells as the header; ragged rows fail with the component type, block ID, row number, actual count, and expected count.

## UI/product components

- `Wireframe` — semantic HTML fragment inside renderer-owned frame.
- `BeforeAfter` — visual before/after comparison.
- `StateGallery` — multiple UI states.

## Tabs contract

Separate panels with `---`; empty panels, including leading, trailing, or consecutive separators, are invalid. Each panel's first line is its visible label. A leading `file:` prefix is optional and omitted from the label; a prefix-only label falls back to `Panel N` for `Tabs` or `Diff N` for `DiffTabs`. Set an optional `label` (or `title`) on the component to name the composite; the visible heading and tablist accessibility name use it, with the stable component ID distinguishing otherwise similar composites.

Interactive output uses a single tab stop for the tab row. Unmodified Left/Right wrap and activate, Home/End activate the boundaries, and Tab or modified navigation keys retain native behavior. When an active panel contains no naturally focusable content, the panel itself remains a Tab stop before focus exits the composite. Real pointer clicks rely on native button focus and activate the panel; programmatic `click()` activates without forcing focus. Static export renders every labeled panel sequentially in source order without hidden state or tab controls.

## Authoring rule

If a common plan element has a component, use the component. Raw HTML is reserved for exceptional one-off visuals.

Component IDs require explicit string values and are document-wide HTML identifiers. Start with a letter and use only letters, numbers, underscores, or hyphens; IDs must not collide across `plan.mdx`, `canvas.mdx`, renderer-owned IDs, generated tab descendants, or light-DOM descendants in raw `Wireframe` and `StateGallery` fragments. IDs inside each ordinary `template` or declarative shadow root are checked for safety and uniqueness within that isolated tree scope, not against the light document. Final rendering verifies that every authored, generated, and renderer-owned ID survives browser document parsing exactly once.

Raw `Wireframe` and `StateGallery` fragments accept only an allowlist of inert HTML (`tools/interactive-plan/raw-html-policy.ts`): text, layout, table, and form-control elements with a fixed attribute set. Scripts, embedded documents (`iframe`, `object`, `embed`), document-level elements (`base`, `meta`, `link`, `style`, `form`), `svg`, `math`, event handlers, `data-*` attributes, `srcdoc`, and `formaction` are rejected. Links allow `http`, `https`, `mailto`, `tel`, and relative URLs; images allow `http`, `https`, relative URLs, and base64 `data:image/png|gif|jpeg|webp`. `style` attributes may not use `url()`, `@import`, `expression()`, CSS escapes, or comments. Fragments must also leave HTML comments and `textarea` closed; `plaintext` is rejected. Unterminated tokenizer states are rejected before they can swallow following components. Component tags must also be complete and have matching closing tags.

Simple PascalCase tags matching the supported names above are Muse components. Dotted and namespaced JSX names such as `<Tabs.Panel>` and `<UI:Callout>` remain opaque authored content. An exact supported name followed by any other continuation, such as `<Tabs!>` or `<Callout=>`, is malformed and rejected.

## Parsing is strict MDX

Each `plan.mdx` and `canvas.mdx` is parsed once as MDX. There is no fallback: a file that is not valid MDX, or a component tag the MDX parse does not see as a real component, is not guessed at. Render then replaces both `dist/index.html` and `dist/static-export.html` with an error page naming the file, line, column and parse message, with no approval, question or checklist controls; `runtime.mjs render` exits 1; review state refuses to load. Earlier exports never stay on disk with live controls.

Raw part bodies (`AnnotatedCode`, `DiffTabs`, `Tabs`, `Table`, `ApiSurface`, `DataModel`, `Wireframe`, `StateGallery` and the other list and diagram parts) must parse as MDX too. When a body holds code, JSON, `Record<string, string>`-style types, HTML that is not JSX, or a literal closing tag such as `</AnnotatedCode>`, wrap it in a fenced code block inside the part. The fence lines are dropped, so the part receives the plain body:

````mdx
<AnnotatedCode id="code" file="render.ts">
```ts
export function render(): { ok: true } { return { ok: true }; }
```
</AnnotatedCode>

<Tabs id="config">
Before
```json
{"version": 1}
```
---
After
new
</Tabs>
````

Fenced HTML in `Wireframe` and `StateGallery` still passes the inert-HTML allowlist below. A `---` line inside a fenced `Tabs` or `DiffTabs` body still separates panels.

Common errors and their one-line fix:

- JSON or code with `{` in prose or a part body: put it in a fenced code block, or escape each brace as `\{`.
- A bare `<`, such as `Latency <100ms`: write `\<100ms` or `&lt;100ms`.
- An HTML comment `<!-- note -->`: use an MDX comment, `{/* note */}`.
- An unclosed void element such as `<img src="x">` in a part: write `<img src="x" />` or fence the HTML.

Known limits: MDX treats a component inside an HTML element such as `<div>` or `<pre>`, or on a line indented by four spaces, as a live component, not as an example. Show component examples only in fenced code blocks or inline code.
