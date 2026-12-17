import CalloutRender from "./Callout/render";
import CalloutSpec from "./Callout/schema";
import CodeRender from "./Code/render";
import CodeSpec from "./Code/schema";
import DiffRender from "./Diff/render";
import DiffSpec from "./Diff/schema";
import FigureRender from "./Figure/render";
import FigureSpec from "./Figure/schema";
import FileTreeRender from "./FileTree/render";
import FileTreeSpec from "./FileTree/schema";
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
import type { RegistryEntry } from "./define";

export const registry = {
  Callout: { spec: CalloutSpec, render: CalloutRender },
  Code: { spec: CodeSpec, render: CodeRender },
  Diff: { spec: DiffSpec, render: DiffRender },
  Figure: { spec: FigureSpec, render: FigureRender },
  FileTree: { spec: FileTreeSpec, render: FileTreeRender },
  Stat: { spec: StatSpec, render: StatRender },
  Stats: { spec: StatsSpec, render: StatsRender },
  StatusBoard: { spec: StatusBoardSpec, render: StatusBoardRender },
  StatusChip: { spec: StatusChipSpec, render: StatusChipRender },
  Step: { spec: StepSpec, render: StepRender },
  Steps: { spec: StepsSpec, render: StepsRender },
  Tab: { spec: TabSpec, render: TabRender },
  Table: { spec: TableSpec, render: TableRender },
  Tabs: { spec: TabsSpec, render: TabsRender },
} satisfies Record<string, RegistryEntry>;

export type ComponentName = keyof typeof registry;
