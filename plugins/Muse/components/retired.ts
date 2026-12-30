/** Parts of the first plan renderer, and what to write instead. */
export const RETIRED_PARTS: Readonly<Record<string, string>> = {
  AnnotatedCode: 'Use <Code file="..." code={`...`} />.',
  ApiSurface: 'Use <Table caption="..."> with pipe rows.',
  ApprovalGate: 'Use <Approve label="...">.',
  ArchitectureDiagram: 'Use <Mermaid caption="..." source={`...`} />.',
  BeforeAfter: 'Use <Tabs label="..."> with a <Tab label="Before"> and a <Tab label="After">.',
  CommentAnchor: "Delete it. Readers can comment on any passage.",
  DataModel: 'Use <Table caption="..."> with pipe rows.',
  DiffTabs: 'Use <Tabs label="..."> with one <Tab> and <Diff file="..." patch={`...`} /> per file.',
  FileMap: 'Use <FileTree label="..." entries={[...]} />.',
  ImplementationTimeline: 'Use <Steps label="..."> with <Step title="..."> children, or <Timeline> for dated work.',
  QuestionForm: 'Use <Ask label="..."> with rows of id | Question | required | Option A; Option B.',
  StateGallery: 'Use one <Wireframe caption="..." html={`...`} /> per state.',
  StatusDashboard: 'Use <StatusBoard label="..."> with rows of Label | Value | [ok] Status.',
};

/** Parts that kept their name but not the way they are written. */
export const PART_USAGE: Readonly<Record<string, string>> = {
  Approve: '<Approve label="..."> with Markdown inside',
  Ask: '<Ask label="..."> with rows of id | Question | required | Option A; Option B',
  Callout: '<Callout tone="note, tip, warn or stop" title="..."> with Markdown inside',
  Checklist: '<Checklist label="..."> with rows of id | Item | required',
  DecisionMatrix: '<DecisionMatrix caption="..." criteria={[{ label: "...", weight: 50 }]} chosen="..."> with rows of Option | score per criterion',
  FileTree: '<FileTree label="..." entries={[{ name: "..." }]} />',
  PlanSummary: '<PlanSummary label="..." items={[{ label: "...", value: "..." }]}> with Markdown inside',
  RiskRegister: '<RiskRegister caption="..."> with rows of Risk | [warn] Likelihood | [stop] Impact | Mitigation',
  Table: '<Table caption="..."> with a header row and pipe rows',
  Tabs: '<Tabs label="..."> with <Tab label="..."> children',
  Wireframe: '<Wireframe caption="..." html={`...`} />',
};

export function usageHint(name: string): string {
  return Object.hasOwn(PART_USAGE, name) ? ` Write it as ${PART_USAGE[name]}.` : "";
}
