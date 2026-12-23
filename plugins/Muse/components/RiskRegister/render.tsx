import type { z } from "zod";

import { Table } from "../../design/patterns/react/document";
import type spec from "./schema";

export default function RiskRegister({ caption, id, risks }: z.infer<typeof spec.props>) {
  const columns = ["Risk", "Likelihood", "Impact", "Mitigation"];
  const rows = risks.map(r => [r.name, { chip: r.likelihood }, { chip: r.impact }, r.mitigation]);
  return <Table id={id} caption={caption} columns={columns} rows={rows} rowHeaders />;
}
