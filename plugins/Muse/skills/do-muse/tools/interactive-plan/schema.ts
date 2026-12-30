import { parse, type DefaultTreeAdapterTypes } from "parse5";

export interface AgentHandoff {
  status: "approved";
  planSlug: string;
  planPath: string;
  approvedAt: string;
  approvedScope: string[];
  decisions: string[];
  answers: Record<string, string | string[]>;
  implementationEntry: string;
  approvalDigest: string;
  verification: string[];
  openRisks: string[];
  /** Open comments the reviewer approved anyway. */
  notes?: string[];
}

function isValidIsoTimestamp(value: unknown): value is string {
  if (typeof value !== "string" || value.trim() !== value) return false;
  const match = value.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(?:Z|([+-])(\d{2}):(\d{2}))$/,
  );
  if (!match || !Number.isFinite(Date.parse(value))) return false;
  const [, year, month, day, hour, minute, second, , offsetHour = "00", offsetMinute = "00"] = match;
  const monthNumber = Number(month);
  return monthNumber >= 1
    && monthNumber <= 12
    && Number(day) >= 1
    && Number(day) <= new Date(Date.UTC(Number(year), monthNumber, 0)).getUTCDate()
    && Number(hour) <= 23
    && Number(minute) <= 59
    && Number(second) <= 59
    && Number(offsetHour) <= 23
    && Number(offsetMinute) <= 59;
}

export function validateAgentHandoff(value: unknown): string[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) return ["AgentHandoff must be an object"];
  const handoff = value as Record<string, unknown>;
  const errors: string[] = [];
  const allowedKeys = [
    "status",
    "planSlug",
    "planPath",
    "approvedAt",
    "approvedScope",
    "decisions",
    "answers",
    "implementationEntry",
    "verification",
    "openRisks",
    "approvalDigest",
    "notes",
  ];
  for (const key of Object.keys(handoff)) {
    if (!allowedKeys.includes(key)) errors.push(`AgentHandoff contains unknown field '${key}'`);
  }
  if (handoff.status !== "approved") errors.push("AgentHandoff.status must be approved");
  for (const key of ["planSlug", "planPath", "implementationEntry"]) {
    if (typeof handoff[key] !== "string" || handoff[key].trim().length === 0) {
      errors.push(`AgentHandoff.${key} must be a nonblank string`);
    }
  }
  if (!isValidIsoTimestamp(handoff.approvedAt)) {
    errors.push("AgentHandoff.approvedAt must be a valid nonblank ISO timestamp");
  }
  if (typeof handoff.approvalDigest !== "string" || !/^[0-9a-f]{64}$/.test(handoff.approvalDigest)) {
    errors.push("AgentHandoff.approvalDigest must be a canonical SHA-256 digest");
  }
  if (handoff.notes !== undefined && !(Array.isArray(handoff.notes) && handoff.notes.every((note) => typeof note === "string"))) {
    errors.push("AgentHandoff.notes must be a string array");
  }
  for (const key of ["approvedScope", "decisions", "verification", "openRisks"]) {
    const entries = handoff[key];
    if (!Array.isArray(entries) || !entries.every((entry) => typeof entry === "string")) {
      errors.push(`AgentHandoff.${key} must be a string array`);
    }
  }
  const answers = handoff.answers;
  if (!answers || typeof answers !== "object" || Array.isArray(answers)) {
    errors.push("AgentHandoff.answers must be an object");
  } else {
    for (const [id, answer] of Object.entries(answers)) {
      if (typeof answer !== "string" && !(Array.isArray(answer) && answer.every((item) => typeof item === "string"))) {
        errors.push(`AgentHandoff.answers['${id}'] must be a string or string array`);
      }
    }
  }
  return errors;
}

export function collectHtmlIds(html: string): string[] {
  const ids: string[] = [];
  const walk = (node: DefaultTreeAdapterTypes.Node): void => {
    if ("attrs" in node) {
      const id = node.attrs.find(({ name }) => name === "id");
      if (id) ids.push(id.value);
    }
    if ("content" in node) walk(node.content);
    if ("childNodes" in node) for (const child of node.childNodes) walk(child);
  };
  walk(parse(html));
  return ids;
}
