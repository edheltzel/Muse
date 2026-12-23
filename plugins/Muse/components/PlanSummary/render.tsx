import type { ReactNode } from "react";
import type { z } from "zod";

import { Callout } from "../../design/patterns/react/document";
import StatusBoard from "../StatusBoard/render";
import type spec from "./schema";

export default function PlanSummary({ id, label, items, children }: z.infer<typeof spec.props> & { children?: ReactNode }) {
  return (
    <Callout id={id} title={label}>
      <StatusBoard id={id && id + "-stats"} label={label} items={items} />
      {children}
    </Callout>
  );
}
