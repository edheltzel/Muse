// Open-time layout-audit heuristics (U9). Pure, DOM-free classification so the severity rules
// can be unit-tested against synthetic rendered-geometry inputs even though the actual DOM
// scraping (getBoundingClientRect/getComputedStyle) can only run in a real browser - happy-dom
// does no real layout, so these functions never touch the DOM themselves.
//
// The client script (client.ts) mirrors this exact classification logic inline, since it is
// inlined standalone with no bundler step to import this module - kept in lockstep manually,
// the same pattern anchoring.ts's resolveAnchor uses for the client's anchor re-resolution.

export interface Rect {
  top: number;
  left: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

export interface ViewportSize {
  width: number;
  height: number;
}

export type LayoutFindingKind = "clipped-control" | "text-off-viewport" | "horizontal-overflow" | "text-occluded";

export interface LayoutFinding {
  kind: LayoutFindingKind;
  selector: string;
  axis: "x" | "y";
  overflowPx: number;
  severity: "error";
}

export interface ControlCandidate {
  selector: string;
  rect: Rect;
  /** True when some ancestor between this control and the document clips it via overflow: hidden/clip. */
  ancestorClips: boolean;
  ancestorClipAxis?: "x" | "y";
  ancestorClipPx?: number;
  /** True for an intentionally hidden/decorative pattern: ellipsis, line-clamp, clip-path/mask,
   * visually-hidden accessibility text, or a control reachable inside an intentional scroller. */
  intentional: boolean;
}

export interface TextCandidate {
  selector: string;
  rect: Rect;
  intentional: boolean;
}

export interface OcclusionCandidate {
  selector: string;
  textRect: Rect;
  siblingRect: Rect;
  siblingOpaque: boolean;
  intentional: boolean;
}

export interface LayoutAuditSample {
  viewport: ViewportSize;
  scrollWidth: number;
  controls: ControlCandidate[];
  texts: TextCandidate[];
  occlusions: OcclusionCandidate[];
}

// Deliberately generous "is this material, not subpixel rounding or a rendering-frame quirk"
// floors. Below-the-fold and to-the-right-in-normal-flow are always reachable by scrolling, so
// only a control/text pushed materially past the *left* edge (no scroll mechanism recovers
// negative-x content) or genuinely clipped by an ancestor counts as unreachable.
const OFFSCREEN_MIN_PX = 24;
const TEXT_ESCAPE_MIN_PX = 24;
const CLIP_MIN_PX = 4;
const CORRELATION_MIN_PX = 24;
const OCCLUSION_RATIO_THRESHOLD = 0.85;
const VISUALLY_HIDDEN_MAX = 2;

function hasArea(rect: Rect): boolean {
  return rect.width > 0 && rect.height > 0;
}

/** Rect area at or below this size is the classic visually-hidden accessibility pattern
 * (1x1px, clipped-to-nothing) rather than a genuine layout failure. */
export function looksVisuallyHidden(rect: Rect): boolean {
  return rect.width <= VISUALLY_HIDDEN_MAX && rect.height <= VISUALLY_HIDDEN_MAX;
}

export function classifyClippedControl(candidate: ControlCandidate): LayoutFinding | null {
  if (candidate.intentional || !hasArea(candidate.rect) || looksVisuallyHidden(candidate.rect)) return null;

  const pushedOffLeft = -candidate.rect.right;
  if (pushedOffLeft > OFFSCREEN_MIN_PX) {
    return {
      kind: "clipped-control",
      selector: candidate.selector,
      axis: "x",
      overflowPx: Math.round(pushedOffLeft),
      severity: "error",
    };
  }

  if (candidate.ancestorClips && (candidate.ancestorClipPx ?? 0) > CLIP_MIN_PX) {
    return {
      kind: "clipped-control",
      selector: candidate.selector,
      axis: candidate.ancestorClipAxis ?? "x",
      overflowPx: Math.round(candidate.ancestorClipPx ?? 0),
      severity: "error",
    };
  }

  return null;
}

export function classifyEscapedText(candidate: TextCandidate): LayoutFinding | null {
  if (candidate.intentional || !hasArea(candidate.rect) || looksVisuallyHidden(candidate.rect)) return null;
  if (-candidate.rect.left > TEXT_ESCAPE_MIN_PX) {
    return {
      kind: "text-off-viewport",
      selector: candidate.selector,
      axis: "x",
      overflowPx: Math.round(-candidate.rect.left),
      severity: "error",
    };
  }
  return null;
}

export function classifyHorizontalOverflow(sample: LayoutAuditSample): LayoutFinding | null {
  const overflowPx = sample.scrollWidth - sample.viewport.width;
  const threshold = Math.max(24, sample.viewport.width * 0.05);
  if (overflowPx <= threshold) return null;

  const correlated = [...sample.controls, ...sample.texts].some((candidate) => {
    if (candidate.intentional || !hasArea(candidate.rect)) return false;
    return candidate.rect.right > sample.viewport.width + CORRELATION_MIN_PX || candidate.rect.left < -CORRELATION_MIN_PX;
  });
  if (!correlated) return null;

  return { kind: "horizontal-overflow", selector: "body", axis: "x", overflowPx: Math.round(overflowPx), severity: "error" };
}

function intersectionArea(a: Rect, b: Rect): number {
  const width = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
  const height = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  return width * height;
}

export function classifyOcclusion(candidate: OcclusionCandidate): LayoutFinding | null {
  if (candidate.intentional || !candidate.siblingOpaque || !hasArea(candidate.textRect)) return null;
  const area = candidate.textRect.width * candidate.textRect.height;
  const covered = intersectionArea(candidate.textRect, candidate.siblingRect) / area;
  if (covered < OCCLUSION_RATIO_THRESHOLD) return null;
  return { kind: "text-occluded", selector: candidate.selector, axis: "y", overflowPx: Math.round(covered * 100), severity: "error" };
}

export function classifyLayoutFindings(sample: LayoutAuditSample): LayoutFinding[] {
  const findings: LayoutFinding[] = [];
  for (const control of sample.controls) {
    const finding = classifyClippedControl(control);
    if (finding) findings.push(finding);
  }
  for (const text of sample.texts) {
    const finding = classifyEscapedText(text);
    if (finding) findings.push(finding);
  }
  const overflow = classifyHorizontalOverflow(sample);
  if (overflow) findings.push(overflow);
  for (const occlusion of sample.occlusions) {
    const finding = classifyOcclusion(occlusion);
    if (finding) findings.push(finding);
  }
  return findings;
}

export function layoutFindingKey(finding: LayoutFinding): string {
  return `${finding.kind}:${finding.selector}:${finding.axis}`;
}

/** Double-sample de-dupe (GP-1 adjacent): keeps only findings whose key is present in both
 * samples, rejecting a finding that only showed up transiently (an animation mid-flight, a
 * one-frame reflow) in a single pass. */
export function intersectLayoutFindings(a: LayoutFinding[], b: LayoutFinding[]): LayoutFinding[] {
  const keysB = new Set(b.map(layoutFindingKey));
  return a.filter((finding) => keysB.has(layoutFindingKey(finding)));
}

export function describeLayoutFinding(finding: LayoutFinding, viewport: ViewportSize): string {
  return `${finding.kind} at ${finding.selector} — ${finding.axis}-axis, ~${finding.overflowPx}px overflow (viewport ${viewport.width}px wide).`;
}
