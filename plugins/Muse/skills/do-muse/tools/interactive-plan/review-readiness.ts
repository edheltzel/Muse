import type { ReviewData, ReviewParts } from "../../../../components/review-context";
import { describeTarget, type Target } from "./anchoring";
import { type CommentMeta, type Intent, type Resolution } from "./review-data";
import type { ReviewThread } from "./review-render";

const ACTIONS: Record<Intent, string> = {
  issue: "fix",
  suggestion: "apply_or_decline",
  question: "answer_without_editing",
  nitpick: "consider",
  todo: "do",
  praise: "none",
};

export interface ReviewItem {
  id: string;
  anchor: string | null;
  /** Set when the comment is about a table cell, diagram part or line that is built from data. */
  target?: Target;
  intent: Intent;
  blocks: boolean;
  requiredAction: string;
  status: "open" | "resolved";
  /** Who acts next. */
  owner: "agent" | "reviewer" | null;
  text: string;
  replacement?: string;
  /** Set for a question: someone else than the person who asked has replied. */
  answered?: boolean;
  resolution?: Resolution;
  replies: { author: string | null; text: string }[];
}

export function reviewItems(threads: ReviewThread[], meta: Record<string, CommentMeta>): ReviewItem[] {
  return threads.map(({ root, replies }) => {
    const saved = Object.hasOwn(meta, root.id) ? meta[root.id] : {};
    const intent = saved.intent ?? (root.kind === "suggestion" ? "suggestion" : "issue");
    const open = root.status !== "resolved";
    const last = replies.at(-1);
    return {
      id: root.id,
      anchor: root.anchorText ?? root.originalText ?? (saved.target ? describeTarget(saved.target) : null),
      ...(saved.target ? { target: saved.target } : {}),
      intent,
      blocks: saved.blocks ?? true,
      requiredAction: ACTIONS[intent],
      status: open ? "open" : "resolved",
      owner: !open ? null : last && last.author !== root.author ? "reviewer" : "agent",
      text: root.text,
      ...(root.replacementText !== undefined ? { replacement: root.replacementText } : {}),
      ...(intent === "question" ? { answered: replies.some(({ author }) => author !== root.author) } : {}),
      ...(!open && saved.resolution ? { resolution: saved.resolution } : {}),
      replies: replies.map(({ author, text }) => ({ author, text })),
    };
  });
}

export interface Readiness {
  /** Reasons approval is refused. Empty means the document can be approved. */
  blockers: string[];
  /** Open comments that do not block. */
  notes: number;
}

export function readiness(items: ReviewItem[], parts: ReviewParts, data: ReviewData): Readiness {
  const open = items.filter((item) => item.status === "open");
  const answered = ({ id, options }: ReviewParts["questions"][number]) =>
    Object.hasOwn(data.answers, id) && data.answers[id].trim() !== "" && (!options || options.includes(data.answers[id]));
  return {
    blockers: [
      ...parts.pending.map((title) => `Not written yet: ${title}`),
      ...open.filter((item) => item.blocks).map((item) => `Open comment: ${item.text || item.anchor || item.id}`),
      ...parts.questions.filter((item) => item.required && !answered(item)).map((item) => `Not answered: ${item.prompt}`),
      ...parts.checks.filter((item) => item.required && !(Object.hasOwn(data.checklist, item.id) && data.checklist[item.id])).map((item) => `Not checked: ${item.label}`),
    ],
    notes: open.filter((item) => !item.blocks).length,
  };
}

