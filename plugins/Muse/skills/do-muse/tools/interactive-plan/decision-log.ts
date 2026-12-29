import { savedAnswer, type Decision, type ReviewData, type ReviewParts } from "../../../../components/review-context";
import { escapeHtml } from "./shared";

export interface LoggedDecision extends Decision {
  question: string;
  answer: string;
  /** Options that were offered and not chosen. */
  notChosen: string[];
}

/** Answered questions, the oldest decision first. */
export function decisionLog({ questions }: ReviewParts, data: ReviewData): LoggedDecision[] {
  return questions.flatMap((question) => {
    const answer = savedAnswer(data, question);
    if (answer === undefined || !Object.hasOwn(data.decisions, question.id)) return [];
    const { asked: _, ...decision } = data.decisions[question.id];
    return [{ ...decision, question: question.prompt, answer, notChosen: (question.options ?? []).filter((option) => option !== answer) }];
  }).sort((a, b) => a.at.localeCompare(b.at));
}

export const dayAndTime = (at: string) => at.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/)?.slice(1).join(" ") ?? at;

export function describeDecision({ question, answer, notChosen, why, by, at }: LoggedDecision): string {
  return `${question} ${answer}${notChosen.length ? ` (not ${notChosen.join(", ")})` : ""}${why ? `, because: ${why}` : ""} - ${by}, ${dayAndTime(at)}`;
}

export function decisionLogHtml(log: LoggedDecision[]): string {
  if (!log.length) return "";
  const rows = log.map(({ question, answer, notChosen, why, by, at }) =>
    `<li><p><time datetime="${escapeHtml(at)}">${escapeHtml(dayAndTime(at))}</time>, ${escapeHtml(by)}</p><p>${escapeHtml(question)} <strong>${escapeHtml(answer)}</strong></p>` +
    (notChosen.length ? `<p>Not chosen: ${escapeHtml(notChosen.join("; "))}</p>` : "") + (why ? `<p>Why: ${escapeHtml(why)}</p>` : "") + "</li>").join("");
  return `<section class="doc muse-decisions" aria-labelledby="muse-decisions-title"><h2 id="muse-decisions-title">Decisions</h2><ol>${rows}</ol></section>`;
}
