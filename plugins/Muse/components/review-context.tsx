import { createContext, useContext } from "react";

export interface ReviewQuestion {
  id: string;
  prompt: string;
  required: boolean;
  options?: string[];
}

export interface ReviewCheck {
  id: string;
  label: string;
  required: boolean;
}

/** What the review parts on one page ask for, collected while it renders. */
export interface ReviewParts {
  questions: ReviewQuestion[];
  checks: ReviewCheck[];
  /** Titles of sections that are not written yet. */
  pending: string[];
  /** Copied into the handoff when the document is approved. */
  scope: string[];
  decisions: string[];
  risks: string[];
}

/** Who answered a question and when, and why if they said so. */
export interface Decision {
  by: string;
  at: string;
  why?: string;
  /** The question or checklist item as it read then. */
  asked?: string;
}

/** Values the reviewer saved in the file's endmatter. */
export interface ReviewData {
  answers: Record<string, string>;
  checklist: Record<string, boolean>;
  decisions: Record<string, Decision>;
}

/** The saved answer, if it still fits: the question reads the same and the option is still there. */
export function savedAnswer({ answers, decisions }: ReviewData, { id, prompt, options }: ReviewQuestion): string | undefined {
  const answer = Object.hasOwn(answers, id) ? answers[id].trim() : "";
  if (!answer || (options && !options.includes(answer)) || !sameWords(decisions, id, prompt)) return undefined;
  return answer;
}

export function isChecked({ checklist, decisions }: ReviewData, { id, label }: ReviewCheck): boolean {
  return Object.hasOwn(checklist, id) && checklist[id] && sameWords(decisions, id, label);
}

function sameWords(decisions: ReviewData["decisions"], id: string, now: string): boolean {
  const asked = Object.hasOwn(decisions, id) ? decisions[id].asked : undefined;
  return asked === undefined || asked === now;
}

export interface ReviewPage {
  data: ReviewData;
  parts: ReviewParts;
  /** Repository files the document names, for the source drawer. */
  files: string[];
  /** Only `muse open` can save, so controls are disabled everywhere else. */
  live: boolean;
  /** Text without the private anchors that stand in for review marks. */
  plain: (text: string) => string;
}

export const ReviewContext = createContext<ReviewPage | null>(null);

export function useReviewPage(): ReviewPage {
  const page = useContext(ReviewContext);
  if (!page) throw new Error("Review parts need a review page around them.");
  return page;
}

export function claimReviewId(page: ReviewPage, id: string): void {
  if ([...page.parts.questions, ...page.parts.checks].some((item) => item.id === id)) {
    throw new Error(`Review id "${id}" is used twice. Each question and checklist item needs its own id.`);
  }
}

export function Policy({ required }: { required: boolean }) {
  return <span className="muse-part__policy">{required ? "Required" : "Optional"}</span>;
}
