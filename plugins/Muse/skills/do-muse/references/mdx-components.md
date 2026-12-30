# MDX Components

Poncho is the default for render and serve. `muse part <Name>` prints the props and an example of a part. In a checkout, the [generated showcase](../../../components/showcase.generated.mdx) shows them all. Any part can be used next to any other in one file.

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
| [Pending](../../../components/Pending/README.md) | Holds the place of a section that is not written yet, and blocks approval. |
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

Use [PlanSummary](../../../components/PlanSummary/README.md) with a label and StatusBoard items. For [DecisionMatrix](../../../components/DecisionMatrix/README.md) and [RiskRegister](../../../components/RiskRegister/README.md), use a caption and pipe rows without headers.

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

Use [Ask](../../../components/Ask/README.md), [Checklist](../../../components/Checklist/README.md) and [Approve](../../../components/Approve/README.md) for what the reviewer decides. `muse open` saves answers and ticks in the file, and approval waits for every `required` one. Ids must be unique across every question and checklist item in the file.

```mdx
<Ask label="Open questions">
rollout | Which rollout do we use? | required | One region first; All regions at once
owner | Who is on call for launch week? | advisory
</Ask>

<Checklist label="Before launch">
rehearsed | Rollback was rehearsed | required
</Checklist>
```

## Writing rules

When a page links to a repository file (`[retry.ts](../../../src/retry.ts#L10)`), or names one in `Code`, `Diff` or `FileTree`, the file's text is put into the page so readers can open it. Only files that git tracks, up to 200 KB. Remember this before you share a page.

Table cells and other pipe rows are plain text. Backticks and bold show as typed there.

If a common plan element has a part, use the part. Raw HTML is for rare one-off visuals inside `Wireframe`.

An `id` is optional. When given, it must be unique in the document.

`Wireframe` accepts only inert HTML (`tools/interactive-plan/raw-html-policy.ts`): text, layout, table and form elements with a fixed set of attributes. Scripts, embedded documents, `svg`, `math`, event handlers and `data-*` attributes are refused. Links allow `http`, `https`, `mailto`, `tel` and relative URLs. Images allow `http`, `https`, relative URLs and base64 PNG, GIF, JPEG or WebP.

## Removed parts

The first plan renderer is gone. These names stop the render with an error that says what to write instead: `AnnotatedCode`, `ApiSurface`, `ApprovalGate`, `ArchitectureDiagram`, `BeforeAfter`, `CommentAnchor`, `DataModel`, `DiffTabs`, `FileMap`, `ImplementationTimeline`, `QuestionForm`, `StateGallery`, `StatusDashboard`. The same goes for `canvas.mdx` and `visual-explainer.json`.

## Parsing is strict MDX

A file that is not valid MDX, or uses an unknown part or a wrong prop, is not guessed at. Render replaces both exports with an error page that names the file, line and column, and exits with code 1. An earlier page never stays next to a broken source.

Common errors and their fix:

- JSON or code with `{` in prose: put it in a fenced code block, or escape each brace as `\{`.
- A bare `<`, such as `Latency <100ms`: write `\<100ms` or `&lt;100ms`.
- An HTML comment `<!-- note -->`: use an MDX comment, `{/* note */}`.
- An unclosed element such as `<img src="x">`: write `<img src="x" />`.

A part inside an HTML element, or on a line indented by four spaces, is live, not an example. Show examples only in fenced code blocks or inline code.
