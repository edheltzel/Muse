import { readFile, realpath } from "node:fs/promises";

import { handoffPaths, version } from "./document-review";
import { parseFrontmatter } from "./mdx-loader";
import { pageFormat, renderPages, resolveSource } from "./render-page";
import { readReviewData } from "./review-data";
import { askedOf, isChecked, savedAnswer, type ReviewQuestion } from "../../../../components/review-context";

/** The blocks of Empryo's `show` tool that Muse uses. */
type Block =
  | { kind: "stats"; items: { label: string; value: string }[] }
  | { kind: "callout"; tone: "ok" | "warn"; title: string; text: string }
  | { kind: "markdown"; text: string }
  | { kind: "choices"; questions: { label: string; options: string[] }[]; submit: string };

export interface ShowView {
  path: string;
  /** Goes into the `show` tool as it is. */
  show: { title: string; summary: string; blocks: Block[] };
  /** What `muse record --question` takes for each question on the card. */
  questions: { ref: string; label: string }[];
}

const MAX_LISTED = 8;
/** `{{ }}` is a formula on a card. */
const plain = (text: string) => text.replace(/\{(?=\{)/g, "{ ").replace(/\s+/g, " ").trim();
const short = (text: string) => { const line = plain(text); return line.length > 160 ? `${line.slice(0, 159)}…` : line; };
const literal = (text: string) => short(text).replace(/[\\`*_[\]<>#|~]/g, "\\$&");

/** The id of a question with a mark of its words, so an answer to an old card cannot land on a new question. */
export const questionRef = (question: ReviewQuestion) => `${question.id}@${version(askedOf(question)).slice(0, 8)}`;

/** A summary of one document for a card in the chat: where the review stands and what it asks. */
export async function showView(path: string): Promise<ShowView> {
  const file = await realpath(await resolveSource(path));
  const source = await readFile(file, "utf8");
  const { items, readiness, parts, title: name } = await renderPages({ source, format: pageFormat(file), path: file });
  const { frontmatter } = parseFrontmatter(source);
  const title = plain(name);
  const data = readReviewData(source);
  const open = items.filter((item) => item.status === "open");
  const asked = parts.questions.filter((question) => savedAnswer(data, question) === undefined);
  const unchecked = parts.checks.filter((check) => !isChecked(data, check));
  const listed = <T>(all: T[], line: (item: T) => string) => [...all.slice(0, MAX_LISTED).map((item) => `- ${line(item)}`), ...(all.length > MAX_LISTED ? [`- and ${all.length - MAX_LISTED} more`] : [])].join("\n");
  const choices = asked.filter(({ options }) => options?.length);
  const written = asked.filter(({ options }) => !options?.length);

  // The status is one word in the file. Only the handoff says which text was approved.
  const digest = await readFile(handoffPaths(file).json, "utf8").then((text) => String(JSON.parse(text).approvalDigest), () => undefined);
  const status = frontmatter.status === "approved" && digest !== version(source) ? "changed since approval" : frontmatter.status;

  const blocks: Block[] = [
    { kind: "stats", items: [
      ...(status ? [{ label: "Status", value: short(status) }] : []),
      { label: "Open comments", value: String(open.length) },
      { label: "Open questions", value: String(asked.length) },
      { label: "Unchecked", value: String(unchecked.length) },
    ] },
    readiness.blockers.length
      ? { kind: "callout", tone: "warn", title: "Not ready to approve", text: readiness.blockers.slice(0, 4).map(literal).join("\n") + (readiness.blockers.length > 4 ? `\nand ${readiness.blockers.length - 4} more` : "") }
      : { kind: "callout", tone: "ok", title: "Ready to approve", text: "Open the page to read it and approve." },
    ...(open.length ? [{ kind: "markdown" as const, text: `**Open comments**\n\n${listed(open, ({ id, text, anchor }) => `${anchor ? `"${literal(anchor)}": ` : ""}${literal(text)} (${id})`)}` }] : []),
    ...(written.length ? [{ kind: "markdown" as const, text: `**Answer in your own words**\n\n${listed(written, ({ prompt }) => literal(prompt))}` }] : []),
    ...(choices.length ? [{ kind: "choices" as const, questions: choices.slice(0, 24).map(({ prompt, options }) => ({ label: plain(prompt), options: options!.slice(0, 24) })), submit: "Send answers" }] : []),
  ];
  return {
    path: file,
    show: { title, summary: `${title}: ${readiness.blockers.length ? `${readiness.blockers.length} left before approval` : "ready to approve"}`, blocks },
    questions: asked.map((question) => ({ ref: questionRef(question), label: plain(question.prompt) })),
  };
}
