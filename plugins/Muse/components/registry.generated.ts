import ApproveRender from "./Approve/render";
import ApproveSpec from "./Approve/schema";
import AskRender from "./Ask/render";
import AskSpec from "./Ask/schema";
import CalloutRender from "./Callout/render";
import CalloutSpec from "./Callout/schema";
import ChartRender from "./Chart/render";
import ChartSpec from "./Chart/schema";
import ChecklistRender from "./Checklist/render";
import ChecklistSpec from "./Checklist/schema";
import CodeRender from "./Code/render";
import CodeSpec from "./Code/schema";
import DecisionMatrixRender from "./DecisionMatrix/render";
import DecisionMatrixSpec from "./DecisionMatrix/schema";
import DiffRender from "./Diff/render";
import DiffSpec from "./Diff/schema";
import EventRender from "./Event/render";
import EventSpec from "./Event/schema";
import FigureRender from "./Figure/render";
import FigureSpec from "./Figure/schema";
import FileTreeRender from "./FileTree/render";
import FileTreeSpec from "./FileTree/schema";
import MermaidRender from "./Mermaid/render";
import MermaidSpec from "./Mermaid/schema";
import PendingRender from "./Pending/render";
import PendingSpec from "./Pending/schema";
import PlanSummaryRender from "./PlanSummary/render";
import PlanSummarySpec from "./PlanSummary/schema";
import RiskRegisterRender from "./RiskRegister/render";
import RiskRegisterSpec from "./RiskRegister/schema";
import StatRender from "./Stat/render";
import StatSpec from "./Stat/schema";
import StatsRender from "./Stats/render";
import StatsSpec from "./Stats/schema";
import StatusBoardRender from "./StatusBoard/render";
import StatusBoardSpec from "./StatusBoard/schema";
import StatusChipRender from "./StatusChip/render";
import StatusChipSpec from "./StatusChip/schema";
import StepRender from "./Step/render";
import StepSpec from "./Step/schema";
import StepsRender from "./Steps/render";
import StepsSpec from "./Steps/schema";
import TabRender from "./Tab/render";
import TabSpec from "./Tab/schema";
import TableRender from "./Table/render";
import TableSpec from "./Table/schema";
import TabsRender from "./Tabs/render";
import TabsSpec from "./Tabs/schema";
import TimelineRender from "./Timeline/render";
import TimelineSpec from "./Timeline/schema";
import WireframeRender from "./Wireframe/render";
import WireframeSpec from "./Wireframe/schema";
import type { RegistryEntry } from "./define";

export const registry = {
  Approve: { spec: ApproveSpec, render: ApproveRender },
  Ask: { spec: AskSpec, render: AskRender },
  Callout: { spec: CalloutSpec, render: CalloutRender },
  Chart: { spec: ChartSpec, render: ChartRender },
  Checklist: { spec: ChecklistSpec, render: ChecklistRender },
  Code: { spec: CodeSpec, render: CodeRender },
  DecisionMatrix: { spec: DecisionMatrixSpec, render: DecisionMatrixRender },
  Diff: { spec: DiffSpec, render: DiffRender },
  Event: { spec: EventSpec, render: EventRender },
  Figure: { spec: FigureSpec, render: FigureRender },
  FileTree: { spec: FileTreeSpec, render: FileTreeRender },
  Mermaid: { spec: MermaidSpec, render: MermaidRender },
  Pending: { spec: PendingSpec, render: PendingRender },
  PlanSummary: { spec: PlanSummarySpec, render: PlanSummaryRender },
  RiskRegister: { spec: RiskRegisterSpec, render: RiskRegisterRender },
  Stat: { spec: StatSpec, render: StatRender },
  Stats: { spec: StatsSpec, render: StatsRender },
  StatusBoard: { spec: StatusBoardSpec, render: StatusBoardRender },
  StatusChip: { spec: StatusChipSpec, render: StatusChipRender },
  Step: { spec: StepSpec, render: StepRender },
  Steps: { spec: StepsSpec, render: StepsRender },
  Tab: { spec: TabSpec, render: TabRender },
  Table: { spec: TableSpec, render: TableRender },
  Tabs: { spec: TabsSpec, render: TabsRender },
  Timeline: { spec: TimelineSpec, render: TimelineRender },
  Wireframe: { spec: WireframeSpec, render: WireframeRender },
} satisfies Record<string, RegistryEntry>;

export type ComponentName = keyof typeof registry;
