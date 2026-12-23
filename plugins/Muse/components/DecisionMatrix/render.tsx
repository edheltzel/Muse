import type { z } from "zod";

import { Table } from "../../design/patterns/react/document";
import type spec from "./schema";

export default function DecisionMatrix({ caption, id, criteria, chosen, options }: z.infer<typeof spec.props>) {
  const total = criteria.reduce((sum, c) => sum + c.weight, 0);
  const columns = ["Option", ...criteria.map(c => c.label + " (weight " + c.weight + ")"), "Weighted score / 5", "Decision"];
  const unselected = chosen ? "Not chosen" : "Pending";
  const rows = options.map(({ name, scores }) => {
    const score = scores.reduce((sum, value, i) => sum + value * criteria[i].weight, 0) / total;
    const decision = name === chosen ? { chip: { tone: "ok" as const, label: "Chosen" } } : unselected;
    return [name, ...scores, Number(score.toFixed(2)), decision];
  });
  return <Table id={id} caption={caption} columns={columns} rows={rows} rowHeaders />;
}
