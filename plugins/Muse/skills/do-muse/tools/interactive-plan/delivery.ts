import type { Outcome } from "./document-review";
import type { ReviewItem } from "./review-readiness";

/** What happened to feedback after the reviewer sent it. An agent reports the last three. */
export const REPORTED = ["done", "stopped", "failed"] as const;
export type Reported = (typeof REPORTED)[number];
export type DeliveryState = "waiting" | "taken" | Reported;

export interface Send {
  sequence: number;
  sentAt: string;
  outcome?: Outcome;
  state: DeliveryState;
  note?: string;
}

export interface AgentState {
  /** An agent waits for feedback right now. */
  listening: boolean;
  /** The document was approved, so this review is over. */
  approved: boolean;
  sends: Send[];
}

export function isReported(value: unknown): value is Reported {
  return (REPORTED as readonly unknown[]).includes(value);
}

const shellQuote = (path: string) => (/^[\w@%+=:,./-]+$/.test(path) ? path : `'${path.replaceAll("'", `'\\''`)}'`);

export const watchCommand = (file: string) => `muse watch ${shellQuote(file)} --json`;

const ACTION: Record<string, string> = {
  fix: "fix this", apply_or_decline: "apply this or say why not", answer_without_editing: "answer this, do not edit the document for it",
  consider: "consider this", do: "do this", none: "nothing to do",
};

/** Open comments as text for an agent that is not connected. */
export function feedbackPrompt(file: string, items: ReviewItem[]): string {
  const open = items.filter((item) => item.status === "open");
  if (!open.length) return `There are no open comments on ${file}.`;
  const lines = open.map((item, i) => {
    const place = item.anchor ? `on "${item.anchor}"` : "on the document";
    const change = item.replacement === undefined ? item.text : `replace it with "${item.replacement}"`;
    const replies = item.replies.map(({ author, text }) => `\n   ${author ?? "Unknown"} replied: ${text}`).join("");
    return `${i + 1}. ${item.id}, ${item.intent}, ${place}: ${change}${replies}\n   What to do: ${ACTION[item.requiredAction] ?? item.requiredAction}.${item.blocks ? " Blocks approval." : ""}`;
  });
  return `A reviewer commented on ${file}. Work through each comment.\n\n${lines.join("\n")}\n\nAnswer each one with: muse reply ${shellQuote(file)} <id> --message "<what you did>"\nClose it with: muse resolve ${shellQuote(file)} <id>\nThen wait for more with: ${watchCommand(file)}\n`;
}
