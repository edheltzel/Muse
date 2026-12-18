import { prepareReview } from "./review-render";
import { compile } from "@mdx-js/mdx";
import { readFile } from "node:fs/promises";
import { basename, isAbsolute, join, relative, resolve } from "node:path";
import { type MdxBlock, type ParsedPlanSource, type VisualPlanManifest, validateBlocks } from "./schema";
import { splitLines, splitPipeFields, findUnquotedTagEnd, KNOWN_MDX_COMPONENTS, RAW_BODY_MDX_COMPONENTS } from "./shared";

export interface LoadedPlanFolder {
  rootDir: string;
  manifest: VisualPlanManifest;
  plan: ParsedPlanSource;
  canvas?: ParsedPlanSource;
}

export interface PlanFolderSources {
  plan: string;
  canvas?: string;
  manifest?: string;
}

export function parseFrontmatter(source: string): { frontmatter: Record<string, string>; body: string } {
  if (!source.startsWith("---\n")) return { frontmatter: {}, body: source };
  const end = source.indexOf("\n---", 4);
  if (end === -1) return { frontmatter: {}, body: source };
  const raw = source.slice(4, end).trim();
  const frontmatter: Record<string, string> = {};
  for (const line of raw.split(/\r?\n/)) {
    const match = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (match) frontmatter[match[1]] = match[2].replace(/^["']|["']$/g, "");
  }
  return { frontmatter, body: source.slice(end + 5).replace(/^\n/, "") };
}

function parseAttrs(raw: string): Record<string, string | boolean | number> {
  const props: Record<string, string | boolean | number> = {};
  const attrPattern = /([A-Za-z_:][A-Za-z0-9_:.-]*)(?:=("[^"]*"|'[^']*'|\{[^}]*\}|[^\s>]+))?/g;
  for (const match of raw.matchAll(attrPattern)) {
    const key = match[1];
    if (!match[2]) {
      props[key] = key === "id" ? "" : true;
      continue;
    }
    let value = match[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    } else if (value.startsWith("{") && value.endsWith("}")) {
      value = value.slice(1, -1).trim().replace(/^["']|["']$/g, "");
    }
    if (/^-?\d+(?:\.\d+)?$/.test(value)) props[key] = Number(value);
    else if (value === "true" || value === "false") props[key] = value === "true";
    else props[key] = value;
  }
  return props;
}

interface OpenComponent {
  attrs: string;
  start: number;
  bodyStart: number;
  type: string;
}

interface RawClosingTag {
  end: number;
  start: number;
}

function findRawClosingTags(body: string, cursor: number, type: string, fences: readonly SourceSpan[]): RawClosingTag[] {
  const matches: RawClosingTag[] = [];
  const starts = new Set<number>();
  const addMatch = (start: number, end: number): void => {
    if (end !== -1 && !starts.has(start) && !fences.some((fence) => start >= fence.start && start < fence.end)) {
      starts.add(start);
      matches.push({ start, end });
    }
  };

  const standalone = new RegExp(`^[\\t ]*</${type}\\s*>[\\t ]*\\r?$`, "gm");
  standalone.lastIndex = cursor;
  for (let match = standalone.exec(body); match; match = standalone.exec(body)) {
    const start = match.index + match[0].indexOf("<");
    addMatch(start, body.indexOf(">", start));
  }

  const prefix = `</${type}`;
  for (let start = body.indexOf(prefix, cursor); start !== -1; start = body.indexOf(prefix, start + prefix.length)) {
    if (!/[\s>]/.test(body[start + prefix.length] ?? "")) continue;
    addMatch(start, findUnquotedTagEnd(body, start + prefix.length));
  }

  return matches.sort((left, right) => left.start - right.start || left.end - right.end);
}

interface SourceSpan {
  start: number;
  end: number;
}

interface ScannedBlock extends SourceSpan {
  block: MdxBlock;
}

class ComponentSourceError extends Error {
  constructor(
    detail: string,
    readonly at: number,
  ) {
    super(`Malformed MDX component source: ${detail}`);
  }
}

const FENCE_LINE = /^[\t ]*(?:`{3,}|~{3,})[^\r\n]*\r?\n?/;

/**
 * A raw part body may wrap code, JSON or HTML that is not MDX in fenced code
 * blocks. The fence lines are dropped so the part receives its plain body.
 */
function unfence(body: string, start: number, end: number, fences: readonly SourceSpan[]): string {
  let text = "";
  let cursor = start;
  for (const fence of fences) {
    if (fence.start < start || fence.end > end) continue;
    const inner = body.slice(fence.start, fence.end);
    const opening = inner.match(FENCE_LINE)?.[0].length ?? 0;
    const lastLine = inner.lastIndexOf("\n") + 1;
    const closing = lastLine > 0 && /^[\t ]*(?:`{3,}|~{3,})[\t ]*$/.test(inner.slice(lastLine)) ? inner.length - lastLine : 0;
    text += body.slice(cursor, fence.start) + inner.slice(opening, inner.length - closing).replace(/\r?\n$/, "");
    cursor = fence.end;
  }
  return text + body.slice(cursor, end);
}

function scanComponentBlocks(body: string, literals: readonly SourceSpan[], fences: readonly SourceSpan[]): ScannedBlock[] {
  function fail(detail: string, at: number): never {
    throw new ComponentSourceError(detail, at);
  }
  function scan(cursor: number, open: OpenComponent | undefined, blocks: ScannedBlock[]): ScannedBlock[] {
    for (; cursor < body.length;) {
      if (open && RAW_BODY_MDX_COMPONENTS[open.type]) {
        const closingTags = findRawClosingTags(body, cursor, open.type, fences);
        if (!closingTags.length) {
          const mismatched = body.slice(cursor).match(/^[\t ]*<\/([A-Z][A-Za-z0-9]*)\s*>[\t ]*$/m);
          if (mismatched && KNOWN_MDX_COMPONENTS[mismatched[1]]) {
            fail(`closing '${mismatched[1]}' does not match open '${open.type}'`, cursor + (mismatched.index ?? 0));
          }
          fail(`unclosed '${open.type}'`, open.start);
        }

        let finalError: unknown;
        for (const closingTag of closingTags) {
          const suffix = body.slice(closingTag.start + open.type.length + 2, closingTag.end);
          if (suffix.trim()) {
            finalError = new ComponentSourceError(`malformed closing '${open.type}'`, closingTag.start);
            continue;
          }
          const props = parseAttrs(open.attrs);
          const block: MdxBlock = {
            id: typeof props.id === "string" ? props.id : "",
            type: open.type,
            props,
            body: unfence(body, open.bodyStart, closingTag.start, fences).trim(),
          };
          try {
            return scan(closingTag.end + 1, undefined, [...blocks, { block, start: open.start, end: closingTag.end + 1 }]);
          } catch (error) {
            finalError = error;
          }
        }
        throw finalError;
      }

      const start = body.indexOf("<", cursor);
      if (start === -1) break;
      if (!open) {
        const literal = literals.find((range) => start >= range.start && start < range.end);
        if (literal) {
          cursor = literal.end;
          continue;
        }
      }
      const candidate = body.slice(start);
      const token = candidate.match(/^<(\/?)([A-Z][A-Za-z0-9]*)(?=[\s/>])/);
      if (!token) {
        const prefix = candidate.match(/^<(\/?)([A-Z][A-Za-z0-9]*)/);
        if (prefix && KNOWN_MDX_COMPONENTS[prefix[2]]) {
          const type = prefix[2];
          const continuation = candidate[prefix[0].length];
          if (continuation !== "." && continuation !== ":") {
            const detail = continuation === undefined
              ? `incomplete tag '<${prefix[1]}${type}'`
              : `illegal continuation '${continuation}' after supported component name '${type}'`;
            fail(detail, start);
          }
        }
        cursor = start + 1;
        continue;
      }

      const closing = token[1] === "/";
      const type = token[2];
      const supported = Boolean(KNOWN_MDX_COMPONENTS[type]);
      const tagEnd = findUnquotedTagEnd(body, start + token[0].length);
      if (tagEnd === -1) {
        fail(`incomplete tag '<${closing ? "/" : ""}${type}'`, start);
      }
      const suffix = body.slice(start + token[0].length, tagEnd);
      const selfClosing = /\/\s*$/.test(suffix);
      cursor = tagEnd + 1;

      if (open && KNOWN_MDX_COMPONENTS[open.type] && !supported) continue;

      if (closing) {
        if (suffix.trim()) {
          fail(`malformed closing '${type}'`, start);
        }
        if (!open) fail(`unexpected closing '${type}'`, start);
        if (open.type !== type) {
          fail(`closing '${type}' does not match open '${open.type}'`, start);
        }
        const props = parseAttrs(open.attrs);
        blocks.push({
          block: {
            id: typeof props.id === "string" ? props.id : "",
            type,
            props,
            body: body.slice(open.bodyStart, start).trim(),
          },
          start: open.start,
          end: tagEnd + 1,
        });
        open = undefined;
        continue;
      }

      if (open) {
        if (supported) {
          fail(`nested '${type}' inside '${open.type}' is not supported`, start);
        }
        continue;
      }

      const attrs = selfClosing ? suffix.replace(/\/\s*$/, "") : suffix;
      if (selfClosing) {
        const props = parseAttrs(attrs);
        blocks.push({ block: { id: typeof props.id === "string" ? props.id : "", type, props, body: "" }, start, end: tagEnd + 1 });
      } else {
        open = { attrs, bodyStart: tagEnd + 1, start, type };
      }
    }

    if (open) fail(`unclosed '${open.type}'`, open.start);
    return blocks;
  }

  return scan(0, undefined, []);
}

type AstNode = {
  type?: string;
  children?: AstNode[];
  position?: { start?: { offset?: number }; end?: { offset?: number } };
};

const MDX_LITERAL_NODE_TYPES = new Set(["code", "inlineCode", "mdxFlowExpression", "mdxTextExpression", "mdxjsEsm"]);

function collectLiterals(tree: AstNode, types: ReadonlySet<string>): SourceSpan[] {
  const literals: SourceSpan[] = [];
  const visit = (node: AstNode): void => {
    const start = node.position?.start?.offset;
    const end = node.position?.end?.offset;
    if (node.type !== undefined && types.has(node.type) && typeof start === "number" && typeof end === "number") {
      literals.push({ start, end });
    }
    for (const child of node.children ?? []) visit(child);
  };
  visit(tree);
  return literals;
}

export class PlanParseError extends Error {
  constructor(
    readonly file: string,
    readonly line: number,
    readonly column: number,
    readonly reason: string,
  ) {
    super(`${file} line ${line}, column ${column}: ${reason}`);
    this.name = "PlanParseError";
  }
}

export function frontmatterLineCount(source: string, body: string): number {
  return source.endsWith(body) ? (source.slice(0, source.length - body.length).match(/\n/g)?.length ?? 0) : 0;
}

function planParseError(error: unknown, file: string, lineOffset: number): PlanParseError {
  const place = error as { line?: number; column?: number; reason?: string; message?: string };
  return new PlanParseError(
    file,
    (place.line ?? 1) + lineOffset,
    place.column ?? 1,
    place.reason ?? place.message ?? String(error),
  );
}

/**
/**
 * Parses a plan body as MDX for inspection, once. A body that is not valid
 * MDX fails closed with a PlanParseError: no raw scan guesses its controls.
 */
export async function inspectMdxBody(source: string, file: string, inspect: (tree: AstNode) => void): Promise<void> {
  const { body } = parseFrontmatter(source);
  try {
    await compile(body, { format: "mdx", remarkPlugins: [() => inspect] as never });
  } catch (error) {
    throw planParseError(error, file, frontmatterLineCount(source, body));
  }
}

function parseErrorAt(source: string, body: string, file: string, at: number, reason: string): PlanParseError {
  const before = body.slice(0, at).split("\n");
  return new PlanParseError(file, before.length + frontmatterLineCount(source, body), before[before.length - 1].length + 1, reason);
}

const JSX_ELEMENT_TYPES = new Set(["mdxJsxFlowElement", "mdxJsxTextElement"]);
const CODE_BLOCK_TYPES = new Set(["code"]);

async function inspectSource(source: string, file: string) {
  let literals: SourceSpan[] = [];
  let fences: SourceSpan[] = [];
  let elements = new Set<number>();
  await inspectMdxBody(source, file, (tree) => {
    literals = collectLiterals(tree, MDX_LITERAL_NODE_TYPES);
    fences = collectLiterals(tree, CODE_BLOCK_TYPES);
    elements = new Set(collectLiterals(tree, JSX_ELEMENT_TYPES).map((span) => span.start));
  });
  return { literals, fences, elements };
}

interface PlanSourceDraft {
  parsed: ParsedPlanSource;
  prose: { block: MdxBlock; preferredId?: string }[];
}

function proseBlock(text: string, title: string): MdxBlock {
  return { id: "", type: "Callout", props: { tone: "note", title }, body: text };
}

/**
 * Prose and code between real components become note blocks instead of
 * being dropped, so a guide can mention a component in a fence beside the
 * real thing without losing the surrounding text.
 */
export function preparePlan(raw: string, file: string) {
  try {
    return prepareReview(raw);
  } catch (error) {
    throw planParseError(error, file, 0);
  }
}

async function draftMdxSource(raw: string, file: string): Promise<PlanSourceDraft> {
  const { source, view: review } = preparePlan(raw, file);
  const { frontmatter, body } = parseFrontmatter(source);
  const { literals, fences, elements } = await inspectSource(source, file);
  let scanned: ScannedBlock[];
  try {
    scanned = scanComponentBlocks(body, literals, fences);
  } catch (error) {
    if (error instanceof ComponentSourceError) throw parseErrorAt(source, body, file, error.at, error.message);
    throw error;
  }
  const stray = scanned.find((entry) => !elements.has(entry.start));
  if (stray) throw parseErrorAt(source, body, file, stray.start, `<${stray.block.type}> is not an MDX component here`);
  const prose: PlanSourceDraft["prose"] = [];

  if (scanned.length === 0) {
    const block = proseBlock(body.trim(), frontmatter.title ?? "Plan");
    prose.push({ block, preferredId: String(frontmatter.slug ?? "markdown-body") });
    return { parsed: { frontmatter, blocks: [block], raw, review }, prose };
  }

  const blocks: MdxBlock[] = [];
  const addProse = (text: string): void => {
    if (!text.trim()) return;
    const block = proseBlock(text.trim(), "Notes");
    prose.push({ block });
    blocks.push(block);
  };
  let cursor = 0;
  for (const entry of scanned) {
    addProse(body.slice(cursor, entry.start));
    blocks.push(entry.block);
    cursor = entry.end;
  }
  addProse(body.slice(cursor));
  return { parsed: { frontmatter, blocks, raw, review }, prose };
}

/**
 * Prose ids are allocated against one reserved set shared by every source of
 * a plan folder, so a plan and canvas with the same slug never collide.
 */
function allocateProseIds(drafts: readonly PlanSourceDraft[]): ParsedPlanSource[] {
  const taken = new Set<string>(["canvas"]);
  const reserve = (id: string): void => {
    taken.add(id);
    taken.add(`${id}-title`);
  };
  for (const { parsed, prose } of drafts) {
    const proseBlocks = new Set(prose.map((entry) => entry.block));
    for (const block of parsed.blocks) if (!proseBlocks.has(block)) reserve(block.id);
  }
  let counter = 0;
  for (const { parsed, prose } of drafts) {
    const slugBase = String(parsed.frontmatter.slug ?? "markdown-body");
    for (const { block, preferredId } of prose) {
      let id = preferredId ?? "";
      while (!id || taken.has(id) || taken.has(`${id}-title`)) {
        counter += 1;
        id = `${slugBase}-prose-${counter}`;
      }
      reserve(id);
      block.id = id;
      block.props = { id, ...block.props };
    }
  }
  return drafts.map(({ parsed }) => {
    const view = parsed.review;
    if (!view) return parsed;
    const anchors = new RegExp(view.token + "(\\d+)\uE001", "gu");
    for (const block of parsed.blocks) {
      if (block.type !== "QuestionForm" && block.type !== "Checklist") continue;
      for (const line of splitLines(block.body)) {
        if (splitPipeFields(line).some((field, index) => index !== 1 && field.includes(view.token))) {
          throw new Error(block.id + ": review mark in a control field; mark the label instead");
        }
      }
    }
    const blocks = parsed.blocks.map((block) => ({
      ...block,
      body: block.body.replace(anchors, (_, n) => view.marks[Number(n)].span.raw),
    }));
    return { ...parsed, blocks, reviewBlocks: parsed.blocks };
  });
}

export async function parseMdxSource(source: string): Promise<ParsedPlanSource> {
  const [parsed] = allocateProseIds([await draftMdxSource(source, "plan.mdx")]);
  return parsed;
}

function singleLine(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0 && !/[\u0000-\u001f\u007f]/.test(value);
}

export function confinedRelativePath(rootDir: string, entry: string): boolean {
  if (isAbsolute(entry) || /^[A-Za-z]:[\\/]/.test(entry) || entry.startsWith("\\\\") || entry.includes("\0") || entry.replaceAll("\\", "/").split("/").includes("..")) return false;
  const root = resolve(rootDir);
  const path = resolve(root, entry);
  const fromRoot = relative(root, path);
  return fromRoot.length > 0 && !fromRoot.startsWith(`..${process.platform === "win32" ? "\\" : "/"}`) && !isAbsolute(fromRoot);
}

function parseManifest(rootDir: string, plan: ParsedPlanSource, source?: string): VisualPlanManifest {
  const defaults: Record<string, unknown> = {
    kind: plan.frontmatter.kind ?? "plan",
    slug: plan.frontmatter.slug ?? basename(rootDir),
    title: plan.frontmatter.title ?? plan.frontmatter.slug ?? basename(rootDir),
    createdAt: plan.frontmatter.createdAt ?? "1970-01-01T00:00:00.000Z",
    source: [],
    entry: "plan.mdx",
    dist: "dist",
    localOnly: true,
  };
  let supplied: Record<string, unknown> = {};
  if (source !== undefined) {
    const parsed = JSON.parse(source) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Visual plan manifest must be an object");
    supplied = parsed as Record<string, unknown>;
    const allowed: Record<string, true> = {
      kind: true,
      slug: true,
      title: true,
      createdAt: true,
      source: true,
      entry: true,
      dist: true,
      localOnly: true,
    };
    const unknown = Object.keys(supplied).filter((key) => !allowed[key]);
    if (unknown.length) throw new Error(`Visual plan manifest contains unknown field '${unknown[0]}'`);
  }
  const value = { ...defaults, ...supplied };

  const errors: string[] = [];
  if (value.kind !== "plan" && value.kind !== "recap" && value.kind !== "styleguide") errors.push("kind must be plan, recap, or styleguide");
  if (!singleLine(value.slug)) errors.push("slug must be a nonblank single-line string");
  if (!singleLine(value.title)) errors.push("title must be a nonblank single-line string");
  if (
    !singleLine(value.createdAt)
    || !Number.isFinite(Date.parse(value.createdAt))
    || new Date(value.createdAt).toISOString() !== value.createdAt
  ) {
    errors.push("createdAt must be a canonical ISO timestamp");
  }
  if (
    !Array.isArray(value.source)
    || value.source.some((entry) => !singleLine(entry) || !confinedRelativePath(rootDir, entry))
  ) {
    errors.push("source must be an array of nonblank single-line relative paths confined beneath the plan root");
  }
  if (value.entry !== "plan.mdx" || !confinedRelativePath(rootDir, value.entry)) {
    errors.push("entry must identify the loaded plan.mdx beneath the plan root");
  }
  if (!singleLine(value.dist) || !confinedRelativePath(rootDir, value.dist)) {
    errors.push("dist must be a nonblank relative path confined beneath the plan root");
  }
  if (value.localOnly !== true) errors.push("localOnly must be true");
  if (errors.length) throw new Error(`Invalid visual plan manifest:\n${errors.join("\n")}`);
  return value as unknown as VisualPlanManifest;
}

export async function loadPlanFolderFromSources(rootDir: string, sources: PlanFolderSources): Promise<LoadedPlanFolder> {
  const drafts = await Promise.all([
    draftMdxSource(sources.plan, "plan.mdx"),
    ...(sources.canvas === undefined ? [] : [draftMdxSource(sources.canvas, "canvas.mdx")]),
  ]);
  const [plan, canvas] = allocateProseIds(drafts);
  const manifest = parseManifest(rootDir, plan, sources.manifest);
  const errors = validateBlocks([...plan.blocks, ...(canvas?.blocks ?? [])], canvas ? ["canvas"] : []);
  if (errors.length) throw new Error(`Invalid plan source:\n${errors.join("\n")}`);
  return { rootDir, manifest, plan, canvas };
}

async function readOptionalFile(path: string): Promise<string | undefined> {
  try {
    return await readFile(path, "utf8");
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT") return undefined;
    throw error;
  }
}

export async function loadPlanFolder(rootDir: string): Promise<LoadedPlanFolder> {
  const [plan, canvas, manifest] = await Promise.all([
    readFile(join(rootDir, "plan.mdx"), "utf8"),
    readOptionalFile(join(rootDir, "canvas.mdx")),
    readOptionalFile(join(rootDir, "visual-explainer.json")),
  ]);
  return loadPlanFolderFromSources(rootDir, { plan, canvas, manifest });
}
