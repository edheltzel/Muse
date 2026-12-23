import { Stat, Stats } from "../../design/patterns/react/document";
import type { ChipTone } from "../define";

interface StatusBoardProps {
  label: string;
  id?: string;
  items: { label: string; value: string; tone?: ChipTone; status?: string; delta?: string }[];
}

export default function StatusBoard({ label, id, items }: StatusBoardProps) {
  return (
    <Stats label={label} id={id}>
      {items.map((item, index) => (
        <Stat key={index} label={item.label} value={item.value} tone={item.tone} status={item.status} delta={item.delta} />
      ))}
    </Stats>
  );
}
