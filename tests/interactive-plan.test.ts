import { afterEach, describe, expect, mock, spyOn, test } from "bun:test";
import { createHash } from "node:crypto";
import * as fs from "node:fs/promises";
import type { PathLike } from "node:fs";
import { chmod, cp, lstat, mkdir, mkdtemp, readFile, readdir, readlink, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  Browser,
  Window,
  type Document as HappyDocument,
  type Element as HappyElement,
  type HTMLElement as HappyHTMLElement,
  type HTMLInputElement as HappyHTMLInputElement,
  type IKeyboardEventInit,
  type KeyboardEvent as HappyKeyboardEvent,
  type Node as HappyNode,
} from "happy-dom";

import { resolveAnchor, resolveAnchors } from "../plugins/Muse/skills/muse/tools/interactive-plan/anchoring.ts";
import { renderBlock } from "../plugins/Muse/skills/muse/tools/interactive-plan/components.ts";
import { interactivePlanInteractionScript, interactivePlanReviewScript, staticPlanClientScript } from "../plugins/Muse/skills/muse/tools/interactive-plan/client.ts";
import {
  classifyClippedControl,
  classifyEscapedText,
  classifyHorizontalOverflow,
  classifyLayoutFindings,
  classifyOcclusion,
  describeLayoutFinding,
  intersectLayoutFindings,
  type ControlCandidate,
  type LayoutAuditSample,
  type LayoutFinding,
  type Rect,
  type TextCandidate,
} from "../plugins/Muse/skills/muse/tools/interactive-plan/layout-audit.ts";
import { decodeMarkdownText, encodeMarkdownText, formatAgentHandoffMarkdown, generateAgentHandoff, parseAgentHandoffMarkdown } from "../plugins/Muse/skills/muse/tools/interactive-plan/handoff.ts";
import { setIdleDemotionMsForTesting } from "../plugins/Muse/skills/muse/tools/interactive-plan/live-sessions.ts";
import { loadPlanFolder } from "../plugins/Muse/skills/muse/tools/interactive-plan/mdx-loader.ts";
import { acquirePlanLock, tryUnixFlockForTesting } from "../plugins/Muse/skills/muse/tools/interactive-plan/plan-lock.ts";
import type { AgentHandoff, FeedbackItem, ReviewState } from "../plugins/Muse/skills/muse/tools/interactive-plan/schema.ts";
import { validateRenderedHtmlIds } from "../plugins/Muse/skills/muse/tools/interactive-plan/schema.ts";
import { renderPlanFolder, renderPlanHtml } from "../plugins/Muse/skills/muse/tools/interactive-plan/render.ts";
import { servePlan } from "../plugins/Muse/skills/muse/tools/interactive-plan/server.ts";
import { MDX_COMPONENT_META, MDX_COMPONENT_NAMES, RAW_BODY_MDX_COMPONENTS } from "../plugins/Muse/skills/muse/tools/interactive-plan/shared.ts";
import {
  addComment,
  addFeedback,
  appendChatMessage,
  approvePlan,
  readComments,
  readFeedback,
  readPublishedArtifact,
  readReviewSnapshot,
  readReviewState,
  readTranscript,
  resolveComment,
  updateReviewState,
} from "../plugins/Muse/skills/muse/tools/interactive-plan/state-store.ts";

const repoRoot = join(import.meta.dir, "..");
const fixturesRoot = join(repoRoot, "tests", "fixtures", "interactive-plans");
afterEach(() => {
  mock.restore();
});

const fontAssetRoot = join(repoRoot, "plugins", "Muse", "skills", "muse", "tools", "interactive-plan", "assets");
const expectedFontAssets = {
  "bricolage-grotesque-latin-500-normal.woff2": {
    sha256: "b62688707e0820a9cf2a98e9b0349fbb348fd17f76b70a05b53e7a668e3f406f",
    sha384: "qn7O2kwYDNO8BB07VtIMUe0lUqq3WYJ/okIrACPResGQn0vViFROEt3SGde7RySe",
    package: "@fontsource/bricolage-grotesque",
    version: "5.2.10",
    notice: "notices/fontsource-bricolage-grotesque-5.2.10-LICENSE.txt",
  },
  "bricolage-grotesque-latin-600-normal.woff2": {
    sha256: "b34fc8c1ef0ac8798455ac2979eae4b4f90f0d327e3584d1032fa77a8a9a66ca",
    sha384: "Ilh1L/tmtUzFnpC1cwkNgBNnW+urzfbLETMexxhppi4RurOQbreAwtqAuodE8gcS",
    package: "@fontsource/bricolage-grotesque",
    version: "5.2.10",
    notice: "notices/fontsource-bricolage-grotesque-5.2.10-LICENSE.txt",
  },
  "bricolage-grotesque-latin-700-normal.woff2": {
    sha256: "4c373ce3c1cca41c864eb3e27c059a59fc6310547ab9c9b6cd780d387ba24206",
    sha384: "I1AMB8Mhv2nNTsttl0xrwLBvxe4XMocWs9FDGXH6AqBsgZTPNWagTukzMpe7LPST",
    package: "@fontsource/bricolage-grotesque",
    version: "5.2.10",
    notice: "notices/fontsource-bricolage-grotesque-5.2.10-LICENSE.txt",
  },
  "fragment-mono-latin-400-normal.woff2": {
    sha256: "44c4e39bff5e76652a24a872cbebabccbcfb20f62c4633b27c1f2745cba86b56",
    sha384: "5pPJBXVgEAccmDzYsxRokikcIMqnLiJSV7qWM3TpHdoPoqSh8vUGD1DWsnEZB0BL",
    package: "@fontsource/fragment-mono",
    version: "5.2.8",
    notice: "notices/fontsource-fragment-mono-5.2.8-LICENSE.txt",
  },
} as const;

const expectedFontNotices = {
  "notices/fontsource-bricolage-grotesque-5.2.10-LICENSE.txt": {
    sha256: "923f4ddf0fd39f9b7794ab0df7332f3d95dc43e8ad7ec2289d6d9e8491177f51",
    copyright: "Copyright 2022 The Bricolage Grotesque Project Authors (https://github.com/ateliertriay/bricolage)",
  },
  "notices/fontsource-fragment-mono-5.2.8-LICENSE.txt": {
    sha256: "d5e728d99896c101da6fe5bdffcdc8cf2618523643b99bd4e9190075f0a0c22e",
    copyright: "Copyright 2022 The Fragment-Mono Project Authors (https://github.com/weiweihuanghuang/fragment-mono) FragmentMono-Italic.ttf: Copyright 2022 The Fragment-Mono Project Authors (https://github.com/weiweihuanghuang/fragment-mono)",
  },
} as const;

async function copyFixture(name: string): Promise<string> {
  const planDir = await mkdtemp(join(tmpdir(), `ve-ip-${name}-`));
  await cp(join(fixturesRoot, name), planDir, { recursive: true });
  return fs.realpath(planDir);
}

async function withFixture<T>(name: string, run: (planDir: string) => Promise<T>): Promise<T> {
  const planDir = await copyFixture(name);
  try {
    return await run(planDir);
  } finally {
    await rm(planDir, { recursive: true, force: true });
  }
}

function expectNoForbiddenRuntimeReferences(html: string): void {
  expect(html).not.toContain("@agent-native/");
  expect(html).not.toMatch(/\bAgent Native\b/);
  expect(html).not.toMatch(/\breact\b/i);
  expect(html).not.toMatch(/\breact-dom\b/i);
}

/** Strips <style> and <script> tag bodies so markup/id assertions aren't tripped up by the
 * shared stylesheet, which (like the pre-existing review-only classes) keeps a few dead
 * collaboration-surface selectors that match no element in the static export. */
function stripStyleAndScriptTags(html: string): string {
  return html.replaceAll(/<style>.*?<\/style>/gs, "").replaceAll(/<script[^>]*>.*?<\/script>/gs, "");
}

type ClientFetch = (url: string, init?: RequestInit) => Promise<Response>;

interface FakeServerSentEvent {
  type: string;
  data: string;
}

/** A minimal EventSource stand-in for happy-dom, which has no native EventSource. Tests drive it
 * with `emit` to simulate the server pushing a named SSE event, matching how the real
 * `/api/events` stream dispatches `event: <type>` / `data: <json>` frames. */
class FakeEventSource {
  readonly url: string;
  closed = false;
  private readonly listeners = new Map<string, Set<(event: FakeServerSentEvent) => void>>();

  constructor(url: string) {
    this.url = url;
  }

  addEventListener(type: string, handler: (event: FakeServerSentEvent) => void): void {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type)!.add(handler);
  }

  removeEventListener(type: string, handler: (event: FakeServerSentEvent) => void): void {
    this.listeners.get(type)?.delete(handler);
  }

  close(): void {
    this.closed = true;
  }

  emit(type: string, data: unknown): void {
    const handlers = this.listeners.get(type);
    if (!handlers) return;
    const event = { type, data: JSON.stringify(data) };
    for (const handler of [...handlers]) handler(event);
  }
}

function trackedFakeEventSourceCtor(): { ctor: new (url: string) => FakeEventSource; instances: FakeEventSource[] } {
  const instances: FakeEventSource[] = [];
  class TrackedFakeEventSource extends FakeEventSource {
    constructor(url: string) {
      super(url);
      instances.push(this);
    }
  }
  return { ctor: TrackedFakeEventSource, instances };
}

interface InstallReviewClientOptions {
  eventSourceCtor?: unknown;
  presetLocalStorage?: Record<string, string>;
  navigatorOverride?: unknown;
  /** Test-only seam for the layout-audit gate (U9): overrides its timing constants and/or
   * injects a synthetic geometry sample so the curtain state machine is exercisable without
   * happy-dom's lack of real layout. Read once by the client script at install time. Tests that
   * don't care about this feature get INERT_LAYOUT_AUDIT_CONFIG by default (see its comment). */
  layoutAuditConfig?: Record<string, unknown>;
}

/** Default layout-audit config for every install that doesn't explicitly opt into exercising it.
 * Without this, the real 150ms/120ms/4000ms production timers would fire for every one of the
 * hundreds of unrelated tests in this file - happy-dom's window.close() does not cancel a
 * pending window.setTimeout (verified directly against happy-dom), so those real timers keep
 * running in the background past each test's teardown, and enough of them piling up across a
 * full suite run measurably contends for the event loop and made an unrelated timing-sensitive
 * test (the chat drawer's send-and-read-back assertion) intermittently flake. Resolving
 * instantly with zero findings sidesteps that entirely for tests that never look at the curtain,
 * exactly like eventSourceCtor defaulting to undefined lets most tests skip real EventSource
 * setup. Tests that actually exercise the curtain pass their own layoutAuditConfig instead. */
const INERT_LAYOUT_AUDIT_CONFIG = {
  settleMs: 0,
  sampleGapMs: 0,
  failOpenMs: 0,
  collectSample: () => ({ viewport: { width: 0, height: 0 }, scrollWidth: 0, controls: [], texts: [], occlusions: [] }),
};

function installReviewClient(
  html: string,
  baseUrl: string,
  clientFetch: ClientFetch,
  prompt: () => string | null = () => null,
  options: InstallReviewClientOptions = {},
): Window {
  const window = new Window({ url: baseUrl });
  for (const [key, value] of Object.entries(options.presetLocalStorage ?? {})) {
    window.localStorage.setItem(key, value);
  }
  (window as unknown as { __museLayoutAuditConfig?: unknown }).__museLayoutAuditConfig = options.layoutAuditConfig ?? INERT_LAYOUT_AUDIT_CONFIG;
  window.document.write(html);
  const install = new Function(
    "window",
    "document",
    "fetch",
    "CSS",
    "crypto",
    "HTMLElement",
    "HTMLInputElement",
    "prompt",
    "localStorage",
    "EventSource",
    "navigator",
    interactivePlanReviewScript,
  ) as (...args: unknown[]) => void;
  install(
    window,
    window.document,
    clientFetch,
    window.CSS,
    window.crypto,
    window.HTMLElement,
    window.HTMLInputElement,
    prompt,
    window.localStorage,
    options.eventSourceCtor,
    options.navigatorOverride ?? window.navigator,
  );
  return window;
}

function clickReviewControl(window: Window, selector: string): void {
  const control = window.document.querySelector(selector);
  if (!control) throw new Error(`Missing review control: ${selector}`);
  control.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));
}

interface ClientFetchTracker {
  fetch: ClientFetch;
  waitForCompleted(count: number): Promise<void>;
}

function trackClientFetch(
  baseUrl: string,
  request: ClientFetch = (url, init) => fetch(new URL(url, baseUrl), init),
): ClientFetchTracker {
  let completed = 0;
  const waiters: Array<{ count: number; resolve: () => void }> = [];
  return {
    async fetch(url, init) {
      try {
        return await request(url, init);
      } finally {
        completed += 1;
        for (let index = waiters.length - 1; index >= 0; index -= 1) {
          if (completed < waiters[index].count) continue;
          waiters[index].resolve();
          waiters.splice(index, 1);
        }
      }
    },
    waitForCompleted(count) {
      if (completed >= count) return Promise.resolve();
      const pending = Promise.withResolvers<void>();
      waiters.push({ count, resolve: pending.resolve });
      return pending.promise;
    },
  };
}

async function settleClientRequests(tracker: ClientFetchTracker, completed: number): Promise<void> {
  await tracker.waitForCompleted(completed);
  const turn = Promise.withResolvers<void>();
  setImmediate(turn.resolve);
  await turn.promise;
}

function tabBlock(type: string, id: string): string {
  return renderBlock({
    id,
    type,
    props: { title: `${type} interaction contract` },
    body: "First\nfirst body\n---\nSecond\nsecond body\n---\nThird\nthird body",
  }, { staticMode: false });
}

function pressTabKey(
  window: Window,
  target: HappyElement,
  key: string,
  modifiers: Partial<Pick<IKeyboardEventInit, "altKey" | "ctrlKey" | "metaKey" | "shiftKey">> = {},
): HappyKeyboardEvent {
  const event = new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...modifiers });
  target.dispatchEvent(event);
  return event;
}

function expectActiveTab(document: HappyDocument, blockId: string, index: number): void {
  const tabs = [...document.querySelectorAll(`#${blockId} > .ve-ip-body > .ve-ip-tabs > [role="tablist"] > [role="tab"]`)];
  const panels = [...document.querySelectorAll(`#${blockId} > .ve-ip-body > .ve-ip-tabs > [role="tabpanel"]`)];
  tabs.forEach((tab, tabIndex) => {
    expect(tab.getAttribute("aria-selected")).toBe(String(tabIndex === index));
    expect(tab.getAttribute("tabindex")).toBe(tabIndex === index ? "0" : "-1");
    expect(panels[tabIndex].hasAttribute("hidden")).toBe(tabIndex !== index);
  });
}

function queryHtml(document: HappyDocument, selector: string): HappyHTMLElement | null {
  return document.querySelector(selector) as HappyHTMLElement | null;
}
const emittedIdCollisionCases = [
  {
    component: "ArchitectureDiagram",
    body: "flowchart LR\nA --> B",
    emittedIds: ["diagram-title", "diagram-instructions", "ve-mermaid-diagram"],
  },
  {
    component: "DiffTabs",
    body: "file: first.ts\n+ first\n---\nfile: second.ts\n+ second",
    emittedIds: ["diagram-title", "diagram-tab-0", "diagram-tab-1", "diagram-panel-0", "diagram-panel-1"],
  },
  {
    component: "Tabs",
    body: "First\n---\nSecond",
    emittedIds: ["diagram-title", "diagram-tab-0", "diagram-tab-1", "diagram-panel-0", "diagram-panel-1"],
  },
].flatMap(({ component, body, emittedIds }) => {
  const generated = `<${component} id="diagram">${body}</${component}>`;
  return emittedIds.flatMap((emittedId) => {
    const authored = `<Callout id="${emittedId}">Collision</Callout>`;
    return [
      { direction: `${component}: authored → emitted in plan`, planBlocks: [authored, generated], canvasBlocks: [], emittedId },
      { direction: `${component}: emitted → authored in plan`, planBlocks: [generated, authored], canvasBlocks: [], emittedId },
      { direction: `${component}: plan authored → canvas emitted`, planBlocks: [authored], canvasBlocks: [generated], emittedId },
      { direction: `${component}: plan emitted → canvas authored`, planBlocks: [generated], canvasBlocks: [authored], emittedId },
    ];
  });
});

function escapeExpectedHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
describe("interactive plan MDX loading", () => {
  test("loads every checked-in fixture through schema validation", async () => {
    const fixtureExpectations = [
      { name: "minimal-plan", kind: "plan", slug: "minimal-plan", blockIds: ["summary", "decisions", "flow", "files", "questions", "checks", "approval"], hasCanvas: false },
      { name: "recap-with-diff", kind: "recap", slug: "recap-with-diff", blockIds: ["summary", "files", "diffs", "approval"], hasCanvas: false },
      { name: "ui-plan-with-canvas", kind: "plan", slug: "ui-plan-with-canvas", blockIds: ["summary", "before-after", "approval"], hasCanvas: true },
      {
        name: "component-library-showcase",
        kind: "styleguide",
        slug: "component-library-showcase",
        blockIds: [
          "summary",
          "status",
          "design-principle",
          "decisions",
          "flow",
          "timeline",
          "risks",
          "file-map",
          "file-tree",
          "code",
          "diffs",
          "tabs",
          "api",
          "data-model",
          "before-after",
          "wireframe",
          "states",
          "component-table",
          "component-anchor",
          "questions",
          "checks",
          "approval",
        ],
        hasCanvas: true,
      },
    ] as const;

    for (const fixture of fixtureExpectations) {
      const plan = await loadPlanFolder(join(fixturesRoot, fixture.name));
      expect(plan.manifest.kind).toBe(fixture.kind);
      expect(plan.manifest.slug).toBe(fixture.slug);
      expect(plan.manifest.localOnly).toBe(true);
      expect(plan.plan.blocks.map((block) => block.id)).toEqual([...fixture.blockIds]);
      expect(Boolean(plan.canvas)).toBe(fixture.hasCanvas);
    }
  });

  test("rejects unknown MDX components and duplicate component ids before rendering", async () => {
    const planDir = await mkdtemp(join(tmpdir(), "ve-ip-invalid-"));
    try {
      await writeFile(join(planDir, "plan.mdx"), `---\ntitle: Invalid Plan\nslug: invalid-plan\n---\n\n<PlanSummary id="summary" title="Summary">\nValid block.\n</PlanSummary>\n\n<UnknownWidget id="mystery" />\n\n<Checklist id="summary" title="Duplicate">\nconfirm | Confirm the plan\n</Checklist>\n`);

      let message = "";
      try {
        await loadPlanFolder(planDir);
      } catch (error) {
        message = error instanceof Error ? error.message : String(error);
      }

      expect(message).toContain("Invalid plan source");
      expect(message).toContain("Unknown MDX component 'UnknownWidget' at block 'mystery'");
      expect(message).toContain("Duplicate MDX component id 'summary'");
    } finally {
      await rm(planDir, { recursive: true, force: true });
    }
  });
  test("rejects noncanonical and unconfined manifest identity fields", async () => {
    const invalidValues = [
      { createdAt: "2026-07-01" },
      { source: [""] },
      { source: ["../outside"] },
      { source: ["line\nbreak"] },
      { dist: "../dist" },
      { dist: "/tmp/dist" },
      { entry: "other.mdx" },
    ];
    for (const patch of invalidValues) {
      await withFixture("minimal-plan", async (planDir) => {
        const path = join(planDir, "visual-explainer.json");
        const manifest = JSON.parse(await readFile(path, "utf8"));
        await writeFile(path, JSON.stringify({ ...manifest, ...patch }));
        await expect(loadPlanFolder(planDir)).rejects.toThrow(/createdAt|source|dist|entry/i);
      });
    }
  });

  test("overlays partial manifests on canonical defaults", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      await writeFile(join(planDir, "visual-explainer.json"), JSON.stringify({ slug: "legacy" }));
      const loaded = await loadPlanFolder(planDir);
      expect(loaded.manifest).toMatchObject({
        kind: "plan",
        slug: "legacy",
        entry: "plan.mdx",
        dist: "dist",
        localOnly: true,
      });
      expect(loaded.manifest.createdAt).toMatch(/Z$/);
    });
  });


  test.each([
    ["Tabs", "tab-0"],
    ["Tabs", "panel-0"],
    ["DiffTabs", "tab-0"],
    ["DiffTabs", "panel-0"],
  ])("rejects %s generated %s collisions during load and at the final HTML boundary", async (type, generatedSuffix) => {
    const planDir = await mkdtemp(join(tmpdir(), "ve-ip-id-collision-"));
    const blockId = type.toLowerCase();
    const generatedId = `${blockId}-${generatedSuffix}`;
    try {
      await writeFile(join(planDir, "plan.mdx"), `<${type} id="${blockId}">\nfile: alpha.ts\nalpha\n---\nfile: beta.ts\nbeta\n</${type}>\n<Callout id="${generatedId}">Authored collision</Callout>\n`);

      let loadMessage = "";
      try {
        await loadPlanFolder(planDir);
      } catch (error) {
        loadMessage = error instanceof Error ? error.message : String(error);
      }
      expect(loadMessage).toContain(`Generated HTML id '${generatedId}' for ${type} '${blockId}' collides with an authored block id`);

      await writeFile(join(planDir, "plan.mdx"), `<${type} id="${blockId}">\nfile: alpha.ts\nalpha\n---\nfile: beta.ts\nbeta\n</${type}>\n`);
      const plan = await loadPlanFolder(planDir);
      const shell = `<!doctype html><html><body><div id="${generatedId}"></div>{{CONTENT}}<script>{{CLIENT}}</script></body></html>`;
      let renderMessage = "";
      try {
        await renderPlanHtml(plan, false, shell);
      } catch (error) {
        renderMessage = error instanceof Error ? error.message : String(error);
      }
      expect(renderMessage).toContain(`Rendered HTML contains duplicate id '${generatedId}'`);
    } finally {
      await rm(planDir, { recursive: true, force: true });
    }
  });

  test("rejects unsafe, duplicate, and renderer-owned authored ids", async () => {
    const planDir = await mkdtemp(join(tmpdir(), "ve-ip-authored-ids-"));
    try {
      await writeFile(join(planDir, "plan.mdx"), `<Callout id="shared">Plan block</Callout>\n<Callout id="unsafe id">Unsafe identifier</Callout>\n<Callout id="canvas">Renderer collision</Callout>\n`);
      await writeFile(join(planDir, "canvas.mdx"), `<Callout id="shared">Canvas block</Callout>\n`);

      let message = "";
      try {
        await loadPlanFolder(planDir);
      } catch (error) {
        message = error instanceof Error ? error.message : String(error);
      }

      expect(message).toContain("Duplicate MDX component id 'shared'");
      expect(message).toContain("MDX component 'Callout' has unsafe id 'unsafe id'");
      expect(message).toContain("MDX component id 'canvas' collides with renderer-owned id 'canvas'");
    } finally {
      await rm(planDir, { recursive: true, force: true });
    }
  });


  test("rejects valueless ids and Wireframe descendant collisions", async () => {
    const planDir = await mkdtemp(join(tmpdir(), "ve-ip-wireframe-ids-"));
    try {
      await writeFile(join(planDir, "plan.mdx"), `<Tabs id="tabs">\nFirst\n---\nSecond\n</Tabs>\n<Callout id="shared">Authored block</Callout>\n<Callout id>Missing id value</Callout>\n<Wireframe id="wireframe">\n<div id="tabs-panel-0"></div>\n<div id="shared"></div>\n<div id="canvas"></div>\n<div id="unsafe id"></div>\n<div id></div>\n</Wireframe>\n`);
      await writeFile(join(planDir, "canvas.mdx"), `<Callout id="canvas-content">Canvas block</Callout>\n`);

      let message = "";
      try {
        await loadPlanFolder(planDir);
      } catch (error) {
        message = error instanceof Error ? error.message : String(error);
      }

      expect(message).toContain("MDX component 'Callout' is missing required id");
      expect(message).toContain("Wireframe descendant id 'tabs-panel-0' in 'wireframe' collides with another emitted id");
      expect(message).toContain("Wireframe descendant id 'shared' in 'wireframe' collides with another emitted id");
      expect(message).toContain("Wireframe descendant id 'canvas' in 'wireframe' collides with another emitted id");
      expect(message).toContain("Wireframe descendant has unsafe id 'unsafe id' in 'wireframe'");
      expect(message).toContain("Wireframe 'wireframe' contains an id attribute without a value");
    } finally {
      await rm(planDir, { recursive: true, force: true });
    }
  });

  test("rejects a mismatched Tabs block even when another block is valid", async () => {
    const planDir = await mkdtemp(join(tmpdir(), "ve-ip-malformed-tabs-"));
    try {
      await writeFile(join(planDir, "plan.mdx"), `<Callout id="valid">Valid block</Callout>\n<Tabs id="broken">\nFirst\n---\nSecond\n</DiffTabs>\n`);
      let message = "";
      try {
        await loadPlanFolder(planDir);
      } catch (error) {
        message = error instanceof Error ? error.message : String(error);
      }
      expect(message).toContain("Malformed MDX component source");
      expect(message).toContain("closing 'DiffTabs' does not match open 'Tabs'");
    } finally {
      await rm(planDir, { recursive: true, force: true });
    }
  });
  test("parses quoted tag closers and opaque non-Muse JSX inside supported blocks", async () => {
    const planDir = await mkdtemp(join(tmpdir(), "ve-ip-quoted-tags-"));
    try {
      await writeFile(join(planDir, "plan.mdx"), `<Callout id="comparison" title="A > B">Comparison body</Callout>
<AnnotatedCode id="button-code" file="Button.tsx">
<Button title="A > B">Choose</Button>
</AnnotatedCode>
`);

      const plan = await loadPlanFolder(planDir);
      expect(plan.plan.blocks.map(({ id, type }) => ({ id, type }))).toEqual([
        { id: "comparison", type: "Callout" },
        { id: "button-code", type: "AnnotatedCode" },
      ]);
      expect(plan.plan.blocks[0].props.title).toBe("A > B");
      expect(plan.plan.blocks[1].body).toContain('<Button title="A > B">Choose</Button>');
    } finally {
      await rm(planDir, { recursive: true, force: true });
    }
  });

  test.each([
    {
      type: "AnnotatedCode",
      body: "const tabs = `<Tabs id=\"example\">Panel</Tabs>`;\nconst note = <Callout id=\"note\">Read me</Callout>;\nconst malformed = \"<Callout>\";",
    },
    {
      type: "Tabs",
      body: "file: example.tsx\nconst nested = `<Tabs id=\"example\">Panel</Tabs>`;\n---\nfile: callout.tsx\nconst note = <Callout id=\"note\">Read me</Callout>;",
    },
  ])("preserves supported Muse tags as literal content inside $type", async ({ type, body }) => {
    const planDir = await mkdtemp(join(tmpdir(), "ve-ip-literal-body-"));
    try {
      await writeFile(join(planDir, "plan.mdx"), `<${type} id="literal">\n${body}\n</${type}>\n`);
      const plan = await loadPlanFolder(planDir);
      expect(plan.plan.blocks).toHaveLength(1);
      expect(plan.plan.blocks[0].type).toBe(type);
      expect(plan.plan.blocks[0].body).toBe(body);
    } finally {
      await rm(planDir, { recursive: true, force: true });
    }
  });

  test("backtracks past standalone literal raw closing examples", async () => {
    const planDir = await mkdtemp(join(tmpdir(), "ve-ip-raw-closing-"));
    const source = `<AnnotatedCode id="annotated">\nconst example = \`\n</AnnotatedCode>\n\`;\n</AnnotatedCode>\n<Tabs id="tabs">\nfile: tabs.tsx\nconst example = \`\n</Tabs>\n\`;\n</Tabs>\n<DiffTabs id="diffs">\nfile: diff.ts\nconst example = \`\n</DiffTabs>\n\`;\n</DiffTabs>\n<AnnotatedCode id="following">\nconst following = true;\n</AnnotatedCode>\n`;
    try {
      await writeFile(join(planDir, "plan.mdx"), source);

      const plan = await loadPlanFolder(planDir);

      expect(plan.plan.blocks.map(({ id, type }) => ({ id, type }))).toEqual([
        { id: "annotated", type: "AnnotatedCode" },
        { id: "tabs", type: "Tabs" },
        { id: "diffs", type: "DiffTabs" },
        { id: "following", type: "AnnotatedCode" },
      ]);
      expect(plan.plan.blocks[0].body).toContain("\n</AnnotatedCode>\n");
      expect(plan.plan.blocks[1].body).toContain("\n</Tabs>\n");
      expect(plan.plan.blocks[2].body).toContain("\n</DiffTabs>\n");
    } finally {
      await rm(planDir, { recursive: true, force: true });
    }
  });

  test.each(
    ["\n", "\r\n"].flatMap((newline) =>
      Object.keys(RAW_BODY_MDX_COMPONENTS).flatMap((type) => [
        { newline, order: "inline then multiline", type },
        { newline, order: "multiline then inline", type },
      ]),
    ),
  )("materializes both $type blocks when $order with $newline line endings", async ({ newline, order, type }) => {
    const planDir = await mkdtemp(join(tmpdir(), "ve-ip-mixed-raw-"));
    const first = `<${type} id="first">First</${type}>`;
    const second = `<${type} id="second">${newline}Second${newline}</${type}>`;
    const source = order === "inline then multiline"
      ? `${first}${newline}${second}${newline}`
      : `${second}${newline}${first}${newline}`;
    try {
      await writeFile(join(planDir, "plan.mdx"), source);
      const plan = await loadPlanFolder(planDir);
      const html = await renderPlanHtml(plan);

      expect(plan.plan.blocks.map(({ id, type: blockType }) => ({ id, type: blockType }))).toEqual([
        { id: order === "inline then multiline" ? "first" : "second", type },
        { id: order === "inline then multiline" ? "second" : "first", type },
      ]);
      expect(html).toContain('id="first"');
      expect(html).toContain('id="second"');
    } finally {
      await rm(planDir, { recursive: true, force: true });
    }
  });

  test.each(["\n", "\r\n"])("preserves literal closers while mixed raw types retain source order with %j", async (newline) => {
    const planDir = await mkdtemp(join(tmpdir(), "ve-ip-mixed-raw-types-"));
    const lines = [
      '<AnnotatedCode id="code">const inline = "</AnnotatedCode>";',
      "const standalone = `",
      "</AnnotatedCode>",
      "`;",
      "</AnnotatedCode>",
      '<Tabs id="tabs">First</Tabs>',
      '<DiffTabs id="diffs">',
      "file: before.ts",
      "before",
      "---",
      "file: after.ts",
      "after",
      "</DiffTabs>",
      '<Wireframe id="wireframe"><div>Preview</div></Wireframe>',
    ];
    try {
      await writeFile(join(planDir, "plan.mdx"), `${lines.join(newline)}${newline}`);
      const plan = await loadPlanFolder(planDir);
      const html = await renderPlanHtml(plan);

      expect(plan.plan.blocks.map(({ id, type }) => ({ id, type }))).toEqual([
        { id: "code", type: "AnnotatedCode" },
        { id: "tabs", type: "Tabs" },
        { id: "diffs", type: "DiffTabs" },
        { id: "wireframe", type: "Wireframe" },
      ]);
      expect(plan.plan.blocks[0].body).toContain('"</AnnotatedCode>"');
      expect(plan.plan.blocks[0].body).toContain(`${newline}</AnnotatedCode>${newline}`);
      for (const id of ["code", "tabs", "diffs", "wireframe"]) {
        expect(html).toContain(`id="${id}"`);
      }
    } finally {
      await rm(planDir, { recursive: true, force: true });
    }
  });

  test.each(["\n", "\r\n"])("keeps raw and opaque JSX boundaries intact with %j line endings", async (newline) => {
    const planDir = await mkdtemp(join(tmpdir(), "ve-ip-parser-boundaries-"));
    const lines = [
      '<Tabs.Panel id="opaque-tab">Dotted</Tabs.Panel>',
      '<UI:Callout id="opaque-callout">Namespaced</UI:Callout>',
      '<AnnotatedCode id="raw">',
      'const close = "</AnnotatedCode>";',
      '</AnnotatedCode>',
      '<DiffTabs id="diffs">',
      "file: before.ts",
      "before",
      "---",
      "file: after.ts",
      "after",
      "</DiffTabs>",
    ];
    try {
      await writeFile(join(planDir, "plan.mdx"), `${lines.join(newline)}${newline}`);

      const plan = await loadPlanFolder(planDir);

      expect(plan.plan.blocks.map(({ id, type }) => ({ id, type }))).toEqual([
        { id: "raw", type: "AnnotatedCode" },
        { id: "diffs", type: "DiffTabs" },
      ]);
      expect(plan.plan.blocks[0].body).toBe('const close = "</AnnotatedCode>";');
    } finally {
      await rm(planDir, { recursive: true, force: true });
    }
  });

  test("keeps dotted and namespaced JSX names opaque", async () => {
    const planDir = await mkdtemp(join(tmpdir(), "ve-ip-opaque-jsx-"));
    try {
      const source = `<Tabs.Panel id="tab">Dotted</Tabs.Panel>\n<UI:Callout id="note">Namespaced</UI:Callout>`;
      await writeFile(join(planDir, "plan.mdx"), source);
      const plan = await loadPlanFolder(planDir);
      expect(plan.plan.blocks).toHaveLength(1);
      expect(plan.plan.blocks[0].type).toBe("Callout");
      expect(plan.plan.blocks[0].body).toBe(source);
    } finally {
      await rm(planDir, { recursive: true, force: true });
    }
  });

  test.each([
    {
      name: "nested supported block",
      source: `<Callout id="outer"><Tabs id="inner">Panel</Tabs></Callout>`,
      error: "nested 'Tabs' inside 'Callout' is not supported",
    },
    {
      name: "unclosed supported block",
      source: `<Tabs id="broken">Panel`,
      error: "unclosed 'Tabs'",
    },
    {
      name: "unexpected supported closing tag",
      source: `Plain prose</Tabs>`,
      error: "unexpected closing 'Tabs'",
    },
    {
      name: "closing tag suffix",
      source: `<Tabs id="broken">Panel</Tabs extra>`,
      error: "malformed closing 'Tabs'",
    },
    {
      name: "component-like fallback",
      source: `<Tabs id="broken"`,
      error: "incomplete tag '<Tabs'",
    },
    {
      name: "supported component bang continuation",
      source: `<Tabs! id="broken">Panel</Tabs!>`,
      error: "illegal continuation '!' after supported component name 'Tabs'",
    },
    {
      name: "supported component equals continuation",
      source: `<Callout="broken">Panel</Callout>`,
      error: "illegal continuation '=' after supported component name 'Callout'",
    },
  ])("rejects $name instead of silently recovering", async ({ source, error }) => {
    const planDir = await mkdtemp(join(tmpdir(), "ve-ip-malformed-component-"));
    try {
      await writeFile(join(planDir, "plan.mdx"), source);
      let message = "";
      try {
        await loadPlanFolder(planDir);
      } catch (caught) {
        message = caught instanceof Error ? caught.message : String(caught);
      }
      expect(message).toContain("Malformed MDX component source");
      expect(message).toContain(error);
    } finally {
      await rm(planDir, { recursive: true, force: true });
    }
  });

  test("rejects empty, separator-only, and blank tab panels", async () => {
    const planDir = await mkdtemp(join(tmpdir(), "ve-ip-empty-tabs-"));
    const cases = [
      { body: "", position: 1 },
      { body: "---", position: 1 },
      { body: "---\nFirst", position: 1 },
      { body: "First\n---\n \n---\nSecond", position: 2 },
      { body: "First\n---", position: 2 },
    ];
    try {
      for (const item of cases) {
        await writeFile(join(planDir, "plan.mdx"), `<Tabs id="bad-tabs">\n${item.body}\n</Tabs>\n`);
        let message = "";
        try {
          await loadPlanFolder(planDir);
        } catch (error) {
          message = error instanceof Error ? error.message : String(error);
        }
        expect(message).toContain(`Tabs 'bad-tabs' contains an empty panel at position ${item.position}`);
      }
    } finally {
      await rm(planDir, { recursive: true, force: true });
    }
  });
  test("inventories StateGallery ids with authored, generated, renderer, and canvas ids", async () => {
    const planDir = await mkdtemp(join(tmpdir(), "ve-ip-state-gallery-ids-"));
    try {
      await writeFile(join(planDir, "plan.mdx"), `<Tabs id="tabs">First\n---\nSecond</Tabs>
<Callout id="shared">Authored block</Callout>
<StateGallery id="states">
<div title="A > B" id="tabs-panel-0"></div>
<div id="shared"></div>
<div id="canvas"></div>
<div id="unsafe id"></div>
<div id></div>
</StateGallery>
`);
      await writeFile(join(planDir, "canvas.mdx"), `<Callout id="canvas-content">Canvas</Callout>`);

      let message = "";
      try {
        await loadPlanFolder(planDir);
      } catch (error) {
        message = error instanceof Error ? error.message : String(error);
      }

      expect(message).toContain("StateGallery descendant id 'tabs-panel-0' in 'states' collides with another emitted id");
      expect(message).toContain("StateGallery descendant id 'shared' in 'states' collides with another emitted id");
      expect(message).toContain("StateGallery descendant id 'canvas' in 'states' collides with another emitted id");
      expect(message).toContain("StateGallery descendant has unsafe id 'unsafe id' in 'states'");
      expect(message).toContain("StateGallery 'states' contains an id attribute without a value");
    } finally {
      await rm(planDir, { recursive: true, force: true });
    }
  });

  test("ignores id-like text in raw HTML comments and quoted attributes", async () => {
    const planDir = await mkdtemp(join(tmpdir(), "ve-ip-opaque-ids-"));
    try {
      await writeFile(join(planDir, "plan.mdx"), `<Callout id="shared">Authored block</Callout>
<StateGallery id="states">
<!-- <div id="shared"></div> -->
<div title="example id=shared > comparison"></div>
</StateGallery>
`);

      const plan = await loadPlanFolder(planDir);
      expect(plan.plan.blocks.map((block) => block.id)).toEqual(["shared", "states"]);
    } finally {
      await rm(planDir, { recursive: true, force: true });
    }
  });

  test.each([
    ["script", "const value = '<div id=\"shared\"></div>';"],
    ["style", "#example[id=\"shared\"] { color: red; }"],
    ["textarea", '<div id="shared"></div>'],
    ["title", '<div id="shared"></div>'],
    ["xmp", '<div id="shared"></div>'],
    ["iframe", '<div id="shared"></div>'],
    ["noembed", '<div id="shared"></div>'],
    ["noframes", '<div id="shared"></div>'],
  ])("matches HTML raw/RCDATA semantics for %s descendant ID inventory", async (tag, contents) => {
    const planDir = await mkdtemp(join(tmpdir(), `ve-ip-${tag}-ids-`));
    try {
      await writeFile(join(planDir, "plan.mdx"), `<Callout id="shared">Authored block</Callout>\n<StateGallery id="states">\n<${tag}>${contents}</${tag}>\n</StateGallery>\n`);

      const plan = await loadPlanFolder(planDir);

      expect(plan.plan.blocks.map((block) => block.id)).toEqual(["shared", "states"]);
    } finally {
      await rm(planDir, { recursive: true, force: true });
    }
  });

  test.each([
    ["script", "const value = '<div id=\"opaque\"></div>';"],
    ["style", "#example[id=\"opaque\"] { color: red; }"],
    ["textarea", '<div id="opaque"></div>'],
    ["title", '<div id="opaque"></div>'],
    ["xmp", '<div id="opaque"></div>'],
    ["iframe", '<div id="opaque"></div>'],
    ["noembed", '<div id="opaque"></div>'],
    ["noframes", '<div id="opaque"></div>'],
    ["plaintext", '<div id="opaque"></div>'],
  ])("matches final browser-document raw/RCDATA semantics for %s", (tag, contents) => {
    expect(validateRenderedHtmlIds(`<div id="live"></div><${tag}>${contents}</${tag}>`)).toEqual([]);
  });

  test.each([
    ["comment", "<!--"],
    ["iframe", "<iframe>"],
    ["noembed", "<noembed>"],
    ["noframes", "<noframes>"],
    ["plaintext", "<plaintext>"],
    ["script", '<script type="text/plain">'],
    ["style", "<style>"],
    ["textarea", "<textarea>"],
    ["title", "<title>"],
    ["xmp", "<xmp>"],
  ])("rejects unterminated %s state before raw fragments can swallow following blocks", async (context, opening) => {
    const planDir = await mkdtemp(join(tmpdir(), `ve-ip-unclosed-${context}-`));
    try {
      await writeFile(join(planDir, "plan.mdx"), `<StateGallery id="states">\n${opening}<div id="hidden"></div>\n</StateGallery>\n<Tabs id="tabs">\nFirst\n---\nSecond\n</Tabs>\n`);
      let message = "";
      try {
        await loadPlanFolder(planDir);
      } catch (error) {
        message = error instanceof Error ? error.message : String(error);
      }

      expect(message).toContain(`StateGallery 'states' contains unterminated ${context}`);
    } finally {
      await rm(planDir, { recursive: true, force: true });
    }
  });

  test("requires every expected renderer ID to survive browser parsing exactly once", () => {
    const errors = validateRenderedHtmlIds(
      '<!doctype html><html><body><textarea><section id="required"></section></textarea></body></html>',
      ["required"],
    );

    expect(errors).toContain("Expected rendered HTML id 'required' to materialize exactly once; found 0");
  });

  test("validates IDs within light DOM, template, and declarative shadow scopes", () => {
    const scoped = '<div id="shared"></div><template><div id="shared"></div></template><section><template shadowrootmode="open"><div id="shared"></div></template></section>';
    expect(validateRenderedHtmlIds(scoped, ["shared"])).toEqual([]);
    expect(validateRenderedHtmlIds('<template><div id="duplicate"></div><div id="duplicate"></div></template>'))
      .toContain("Rendered HTML scope 'template 1' contains duplicate id 'duplicate'");
    expect(validateRenderedHtmlIds('<section><template shadowrootmode="open"><div id="duplicate"></div><div id="duplicate"></div></template></section>'))
      .toContain("Rendered HTML scope 'shadow root 1' contains duplicate id 'duplicate'");
  });

  test("applies scoped ID semantics while validating raw fragments", async () => {
    const planDir = await mkdtemp(join(tmpdir(), "ve-ip-scoped-fragment-"));
    try {
      await writeFile(join(planDir, "plan.mdx"), '<StateGallery id="states">\n<div id="shared"></div>\n<template><div id="shared"></div></template>\n<section><template shadowrootmode="open"><div id="shared"></div></template></section>\n</StateGallery>\n');
      expect((await loadPlanFolder(planDir)).plan.blocks.map(({ id }) => id)).toEqual(["states"]);

      await writeFile(join(planDir, "plan.mdx"), '<StateGallery id="states">\n<template><div id="duplicate"></div><div id="duplicate"></div></template>\n</StateGallery>\n');
      let message = "";
      try {
        await loadPlanFolder(planDir);
      } catch (error) {
        message = error instanceof Error ? error.message : String(error);
      }
      expect(message).toContain("StateGallery 'states' template 1 contains duplicate id 'duplicate'");
    } finally {
      await rm(planDir, { recursive: true, force: true });
    }
  });

  test("rendering rejects expected IDs swallowed by shell tokenizer state", async () => {
    const planDir = await mkdtemp(join(tmpdir(), "ve-ip-swallowed-render-"));
    try {
      await writeFile(join(planDir, "plan.mdx"), '<Tabs id="tabs">\nFirst\n---\nSecond\n</Tabs>\n');
      const plan = await loadPlanFolder(planDir);
      const shell = '<!doctype html><html><body><textarea>{{CONTENT}}</textarea><script>{{CLIENT}}</script></body></html>';
      let message = "";
      try {
        await renderPlanHtml(plan, false, shell);
      } catch (error) {
        message = error instanceof Error ? error.message : String(error);
      }

      for (const expectedId of ["tabs", "tabs-tab-0", "tabs-panel-0", "tabs-tab-1", "tabs-panel-1"]) {
        expect(message).toContain(`Expected rendered HTML id '${expectedId}' to materialize exactly once; found 0`);
      }
    } finally {
      await rm(planDir, { recursive: true, force: true });
    }
  });

  test("uses parsed document semantics for duplicate html and body start tags", () => {
    const html = '<!doctype html><html id="structure"><html id="structure"><body id="page"><body id="page"><main id="content"></main></body></html>';
    expect(validateRenderedHtmlIds(html, ["structure", "page", "content"])).toEqual([]);
  });

  test("audits only parsed HTML elements at the final rendered boundary", async () => {
    const planDir = await mkdtemp(join(tmpdir(), "ve-ip-final-html-ids-"));
    try {
      await writeFile(join(planDir, "plan.mdx"), `<Callout id="shell-owned">Body</Callout>`);
      const plan = await loadPlanFolder(planDir);
      const shell = `<!doctype html><html><head><title><div id="title-id"></div></title><style>#example[id="style-id"] { color: red; }</style></head><body><!-- <div id="comment-id"></div> --><textarea><div id="textarea-id"></div></textarea><xmp><div id="xmp-id"></div></xmp><script>const example = '<div id="script-id"></div>';</script><header id="shell-owned"></header><div id></div><div id="unsafe id"></div>{{CONTENT}}<script>{{CLIENT}}</script></body></html>`;
      let message = "";
      try {
        await renderPlanHtml(plan, false, shell);
      } catch (error) {
        message = error instanceof Error ? error.message : String(error);
      }
      expect(message).toContain("Rendered HTML contains duplicate id 'shell-owned'");
      expect(message).toContain("Rendered HTML contains empty id");
      expect(message).toContain("Rendered HTML contains unsafe id 'unsafe id'");
      for (const opaqueId of ["title-id", "style-id", "comment-id", "textarea-id", "xmp-id", "script-id"]) {
        expect(message).not.toContain(opaqueId);
      }
    } finally {
      await rm(planDir, { recursive: true, force: true });
    }
  });

  test("rejects duplicate ids across plan and canvas before rendering", async () => {
    let message = "";
    try {
      await loadPlanFolder(join(fixturesRoot, "invalid-cross-source-duplicates"));
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }

    expect(message).toContain("Invalid plan source");
    expect(message).toContain("Duplicate MDX component id 'shared-block'");
    expect(message).toContain("Duplicate MDX component id 'shared-diagram'");
    expect(message).toContain("Duplicate MDX component id 'canvas'");
  });

  test.each(emittedIdCollisionCases)(
    "rejects $direction id collisions",
    async ({ planBlocks, canvasBlocks, emittedId }) => {
      const planDir = await mkdtemp(join(tmpdir(), "ve-ip-derived-id-collision-"));
      try {
        await writeFile(join(planDir, "plan.mdx"), planBlocks.join("\n\n"));
        if (canvasBlocks.length > 0) {
          await writeFile(join(planDir, "canvas.mdx"), canvasBlocks.join("\n\n"));
        }

        await expect(loadPlanFolder(planDir)).rejects.toThrow(`Duplicate rendered id '${emittedId}'`);
      } finally {
        await rm(planDir, { recursive: true, force: true });
      }
    },
  );
});

describe("interactive plan rendering", () => {
  test("renders the minimal fixture to interactive and static HTML with review chrome", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const { indexPath, staticExportPath } = await renderPlanFolder(planDir);
      const indexHtml = await readFile(indexPath, "utf8");
      const staticHtml = await readFile(staticExportPath, "utf8");

      expect(indexPath.endsWith(join("dist", "index.html"))).toBe(true);
      expect(staticExportPath.endsWith(join("dist", "static-export.html"))).toBe(true);

      const vendoredFontFiles = (await readdir(fontAssetRoot)).filter((filename) => filename.endsWith(".woff2")).sort();
      expect(vendoredFontFiles).toEqual(Object.keys(expectedFontAssets).sort());

      const expectedNoticeManifest = {
        assets: Object.entries(expectedFontAssets).map(([asset, metadata]) => ({
          asset,
          package: metadata.package,
          version: metadata.version,
          notice: metadata.notice,
        })),
      };
      const sourceNoticeManifest = JSON.parse(await readFile(join(fontAssetRoot, "notices", "manifest.json"), "utf8"));
      const distributedNoticeManifest = JSON.parse(await readFile(join(planDir, "dist", "assets", "notices", "manifest.json"), "utf8"));
      expect(sourceNoticeManifest).toEqual(expectedNoticeManifest);
      expect(distributedNoticeManifest).toEqual(expectedNoticeManifest);

      for (const [filename, expectedMetadata] of Object.entries(expectedFontAssets)) {
        const assetPath = join(planDir, "dist", "assets", filename);
        const bytes = await readFile(assetPath);
        expect(createHash("sha256").update(bytes).digest("hex")).toBe(expectedMetadata.sha256);
        expect(createHash("sha384").update(bytes).digest("base64")).toBe(expectedMetadata.sha384);
        expect(indexHtml).toContain(`url("/assets/${filename}")`);

        const noticeMetadata = expectedFontNotices[expectedMetadata.notice];
        const sourceNotice = await readFile(join(fontAssetRoot, expectedMetadata.notice), "utf8");
        const distributedNotice = await readFile(join(planDir, "dist", "assets", expectedMetadata.notice), "utf8");
        expect(distributedNotice).toBe(sourceNotice);
        expect(createHash("sha256").update(sourceNotice).digest("hex")).toBe(noticeMetadata.sha256);
        expect(sourceNotice).toContain(noticeMetadata.copyright);
      }
      expect(indexHtml).not.toContain("fonts.googleapis.com");
      expect(indexHtml).not.toContain("fonts.gstatic.com");
      expect(indexHtml).toContain('integrity="sha384-T/0lMUdJpd2S1ZHtRiofG3htU3xPCrFVeAQ1UUE2TJwlEJSV5NUwn30kP28n238E"');
      expect(staticHtml).toContain("data:font/woff2;base64,");
      expect(staticHtml).not.toContain('url("/assets/');

      expect(indexHtml).toContain("Minimal Interactive Plan");
      expect(indexHtml).toContain("Muse interactive plan");
      expect(indexHtml).toContain("data-block-type=\"PlanSummary\"");
      expect(indexHtml).toContain("class=\"ve-ip-block ve-ip-hero\"");
      expect(indexHtml).toContain("data-theme-toggle");
      expect(indexHtml).toContain("data-plan-questions");
      expect(indexHtml).toContain("data-checklist-id=\"schema\"");
      expect(indexHtml).toContain("data-approve-plan");
      expect(indexHtml).toContain("class=\"mermaid-wrap\"");
      expect(indexHtml).toContain("class=\"mermaid-canvas\"");
      expect(indexHtml).toContain("mermaid.min.js");
      expect(indexHtml).toContain("postJson(\"/api/state\"");

      expect(staticHtml).toContain("Static export. Interactive persistence requires the local review bridge.");
      expect(staticHtml).toContain("Static export: copy this page with the generated handoff packet.");
      expect(staticHtml).not.toContain("postJson(\"/api/state\"");
      expect(staticHtml).toContain("data-theme-toggle");
      expect(staticHtml).toContain("mermaid.min.js");

      // GP-3: the live collaboration layer (chat drawer, presence, annotate/explore mode toggle,
      // copy-as-prompt, per-block feedback, layout-audit curtain, and every /api/*-talking client
      // call) must be entirely absent from the static export - it must make zero network calls.
      expect(indexHtml).toContain("data-chat-drawer");
      expect(indexHtml).toContain("data-chat-toggle");
      expect(indexHtml).toContain("data-chat-presence");
      expect(indexHtml).toContain("data-mode-toggle");
      expect(indexHtml).toContain("data-copy-prompt");
      expect(indexHtml).toContain("data-layout-curtain");
      expect(indexHtml).toContain("new EventSource(\"/api/events\")");
      expect(indexHtml).toContain("/api/chat");
      expect(indexHtml).toContain("/api/feedback");

      for (const marker of [
        "/api/",
        "EventSource",
        "new EventSource",
        "postJson(",
        "getJson(",
        "data-chat-drawer",
        "data-chat-toggle",
        "data-chat-panel",
        "data-chat-presence",
        "data-chat-messages",
        "data-chat-input",
        "data-chat-send",
        "data-chat-composer",
        "data-copy-prompt",
        "data-copy-prompt-hint",
        "data-layout-curtain",
        "data-curtain-message",
        "data-curtain-show-anyway",
        "data-feedback-list",
      ]) {
        expect(staticHtml).not.toContain(marker);
      }
      // These collaboration markers only ever survive in the static export as dead CSS
      // selectors (matching zero elements, same as pre-existing review-only classes such as
      // .ve-ip-review-sync) - so assert their absence from the markup+script surface instead of
      // the raw file, which is the accurate claim: no functional trace, no network calls.
      const staticMarkupAndScript = stripStyleAndScriptTags(staticHtml);
      expect(staticMarkupAndScript).not.toContain("data-mode-toggle");
      expect(staticMarkupAndScript).not.toContain("ve-ip-annotate-affordance");
      expect(staticMarkupAndScript).not.toContain("data-feedback-submit");

      expectNoForbiddenRuntimeReferences(indexHtml);
      expectNoForbiddenRuntimeReferences(staticHtml);
    });
  });
  test("scopes CommentAnchor title IDs to component explorer cards", async () => {
    const planDir = await mkdtemp(join(tmpdir(), "ve-ip-comment-anchor-render-"));
    const source = '<CommentAnchor id="comment-target" />\n<Callout id="comment-target-title">Valid sibling</Callout>';
    try {
      await writeFile(join(planDir, "plan.mdx"), source);
      const plan = await loadPlanFolder(planDir);
      for (const staticMode of [false, true]) {
        const html = await renderPlanHtml(plan, staticMode);
        expect(html).toContain('id="comment-target"');
        expect(validateRenderedHtmlIds(html, ["comment-target", "comment-target-title", "comment-target-title-title"])).toEqual([]);
      }

      await writeFile(join(planDir, "visual-explainer.json"), JSON.stringify({ kind: "styleguide" }));
      const styleguide = await loadPlanFolder(planDir);
      for (const staticMode of [false, true]) {
        await expect(renderPlanHtml(styleguide, staticMode)).rejects.toThrow("Rendered HTML contains duplicate id 'comment-target-title'");
      }
    } finally {
      await rm(planDir, { recursive: true, force: true });
    }
  });

  test("renders explicit accessible readiness policies in interactive and static output", async () => {
    await withFixture("component-library-showcase", async (planDir) => {
      const { indexPath, staticExportPath } = await renderPlanFolder(planDir);
      for (const html of [await readFile(indexPath, "utf8"), await readFile(staticExportPath, "utf8")]) {
        expect(html).toContain("data-readiness-policy=\"required\"");
        expect(html).toContain("data-readiness-policy=\"advisory\"");
        expect(html).toContain("class=\"ve-ip-readiness-policy ve-ip-readiness-policy--required\">Required</span>");
        expect(html).toContain("class=\"ve-ip-readiness-policy ve-ip-readiness-policy--advisory\">Advisory</span>");
      }
    });
  });

  test("renders review controls behind an explicit hydration authority gate", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const { indexPath, staticExportPath } = await renderPlanFolder(planDir);
      const indexHtml = await readFile(indexPath, "utf8");
      const staticHtml = await readFile(staticExportPath, "utf8");

      expect(indexHtml).toContain('data-review-authority="loading"');
      expect(indexHtml).toContain("Loading saved review");
      expect(indexHtml).toContain("Review controls unlock after server state and comments load.");
      expect(indexHtml).toMatch(/data-review-control[^>]*disabled|disabled[^>]*data-review-control/);
      expect(indexHtml).toContain('data-review-retry');

      expect(staticHtml).toContain('data-review-authority="static"');
      expect(staticHtml).not.toContain("Loading saved review");
    });
  });

  test("renders persistence feedback, readiness, and a human approval receipt", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const { indexPath } = await renderPlanFolder(planDir);
      const indexHtml = await readFile(indexPath, "utf8");

      expect(indexHtml).toContain('data-persistence-key="answer:runtime"');
      expect(indexHtml).toContain('data-persistence-key="checklist:schema"');
      expect(indexHtml).toContain('data-persistence-state="loading"');
      expect(indexHtml).toContain('data-persistence-retry');
      expect(indexHtml).toContain('data-operation-key="answer:runtime"');
      expect(indexHtml).toContain("Saving…");
      expect(indexHtml).toContain("Saved");
      expect(indexHtml).toContain("Save failed; saved value restored.");
      expect(indexHtml).toContain('data-approval-readiness');
      expect(indexHtml).toContain("Required values gate approval; advisory values are saved but never block it.");
      expect(indexHtml).toContain('data-approval-receipt');
      expect(indexHtml).toContain("Approval recorded");
      expect(indexHtml).toContain("agent-handoff.json");
      expect(indexHtml).toContain("agent-handoff.md");
      expect(indexHtml).toContain("Technical details");
    });
  });


  test.each(["Tabs", "DiffTabs"])("%s emits complete tab and panel relationships", (type) => {
    const blockId = `${type.toLowerCase()}-contract`;
    const html = renderBlock({
      id: blockId,
      type,
      props: { title: `${type} contract` },
      body: "file: alpha.ts\nalpha body\n---\nfile: beta.ts\nbeta body\n---\nfile: gamma.ts\ngamma body",
    }, { staticMode: false });
    const tabs = [...html.matchAll(/<button\b[^>]*role="tab"[^>]*>.*?<\/button>/g)].map(([tag]) => tag);
    const panels = [...html.matchAll(/<div\b[^>]*role="tabpanel"[^>]*>/g)].map(([tag]) => tag);

    expect(tabs).toHaveLength(3);
    expect(panels).toHaveLength(3);
    expect(new Set(tabs.map((tag) => tag.match(/\bid="([^"]+)"/)?.[1])).size).toBe(3);
    expect(new Set(panels.map((tag) => tag.match(/\bid="([^"]+)"/)?.[1])).size).toBe(3);

    tabs.forEach((tab, index) => {
      const tabId = `${blockId}-tab-${index}`;
      const panelId = `${blockId}-panel-${index}`;
      expect(tab).toContain(`id="${tabId}"`);
      expect(tab).toContain(`aria-controls="${panelId}"`);
      expect(tab).toContain(`aria-selected="${index === 0}"`);
      expect(tab).toContain(`tabindex="${index === 0 ? 0 : -1}"`);
      expect(tab).toContain(`>${["alpha.ts", "beta.ts", "gamma.ts"][index]}</button>`);
      expect(panels[index]).toContain(`id="${panelId}"`);
      expect(panels[index]).toContain(`aria-labelledby="${tabId}"`);
      expect(panels[index].includes(" hidden")).toBe(index !== 0);
    });
  });

  test.each(["Tabs", "DiffTabs"])("%s static output exposes every labeled panel in source order", (type) => {
    const html = renderBlock({
      id: `${type.toLowerCase()}-static`,
      type,
      props: { title: `${type} static contract` },
      body: "file: alpha.ts\nalpha body\n---\nfile: beta.ts\nbeta body\n---\nfile: gamma.ts\ngamma body",
    }, { staticMode: true });

    expect(html).not.toContain('role="tablist"');
    expect(html).not.toContain('role="tab"');
    expect(html).not.toContain('role="tabpanel"');
    expect(html).not.toContain("data-tab-target");
    expect(html).not.toMatch(/\s(?:hidden|aria-hidden)(?:\s|=|>)/);
    expect(html.match(/class="ve-ip-static-tab-panel"/g)).toHaveLength(3);

    const orderedContent = ["alpha.ts", "alpha body", "beta.ts", "beta body", "gamma.ts", "gamma body"];
    let previousIndex = -1;
    for (const content of orderedContent) {
      const index = html.indexOf(content);
      expect(index).toBeGreaterThan(previousIndex);
      previousIndex = index;
    }
  });

  test.each([
    ["Tabs", "Panel 1"],
    ["DiffTabs", "Diff 1"],
  ])("%s gives a prefix-only panel a fallback label", (type, fallbackLabel) => {
    for (const staticMode of [false, true]) {
      const html = renderBlock({
        id: `${type.toLowerCase()}-fallback`,
        type,
        props: {},
        body: "file:\npanel body",
      }, { staticMode });
      expect(html).toContain(`>${fallbackLabel}<`);
      expect(html).not.toContain("<h3></h3>");
    }
  });

  test.each(["Tabs", "DiffTabs"])("%s executes keyboard, click, and ownership behavior", (type) => {
    const window = new Window();
    const document = window.document;
    try {
      document.body.innerHTML = tabBlock(type, "primary") + tabBlock(type, "secondary");
      const primaryPanel = document.querySelector("#primary-panel-0");
      if (!primaryPanel) throw new Error("Primary panel was not rendered");
      primaryPanel.insertAdjacentHTML("beforeend", tabBlock(type, "nested"));
      const installInteractions = new Function("window", "document", "HTMLElement", "HTMLInputElement", interactivePlanInteractionScript);
      installInteractions(window, document, window.HTMLElement, window.HTMLInputElement);

      const primaryTabs = [...document.querySelectorAll('#primary > .ve-ip-body > .ve-ip-tabs > [role="tablist"] > [role="tab"]')] as HappyHTMLElement[];
      const primaryTablist = primaryTabs[0].parentElement;
      if (!primaryTablist) throw new Error("Primary tablist was not rendered");

      primaryTabs[0].focus();
      expect(pressTabKey(window, primaryTabs[0], "ArrowLeft").defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(primaryTabs[2]);
      expectActiveTab(document, "primary", 2);

      expect(pressTabKey(window, primaryTabs[2], "ArrowRight").defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(primaryTabs[0]);
      expectActiveTab(document, "primary", 0);

      expect(pressTabKey(window, primaryTabs[0], "End").defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(primaryTabs[2]);
      expectActiveTab(document, "primary", 2);

      expect(pressTabKey(window, primaryTabs[2], "Home").defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(primaryTabs[0]);
      expectActiveTab(document, "primary", 0);

      for (const modifiers of [{ altKey: true }, { ctrlKey: true }, { metaKey: true }, { shiftKey: true }]) {
        expect(pressTabKey(window, primaryTabs[0], "ArrowRight", modifiers).defaultPrevented).toBe(false);
        expectActiveTab(document, "primary", 0);
      }

      expect(pressTabKey(window, primaryTabs[0], "Tab").defaultPrevented).toBe(false);
      expectActiveTab(document, "primary", 0);

      const orphan = document.createElement("button");
      orphan.setAttribute("role", "tab");
      orphan.setAttribute("data-tab-target", "missing-panel");
      primaryTablist.append(orphan);
      expect(pressTabKey(window, primaryTabs[2], "ArrowRight").defaultPrevented).toBe(false);
      primaryTabs[0].focus();
      orphan.click();
      expect(document.activeElement).toBe(primaryTabs[0]);
      orphan.remove();
      expectActiveTab(document, "primary", 0);

      primaryTabs[1].click();
      expect(document.activeElement).toBe(primaryTabs[0]);
      expectActiveTab(document, "primary", 1);
      expectActiveTab(document, "nested", 0);
      expectActiveTab(document, "secondary", 0);

      const nestedTabs = [...document.querySelectorAll('#nested > .ve-ip-body > .ve-ip-tabs > [role="tablist"] > [role="tab"]')] as HappyHTMLElement[];
      nestedTabs[1].click();
      expect(document.activeElement).toBe(primaryTabs[0]);
      expectActiveTab(document, "nested", 1);
      expectActiveTab(document, "primary", 1);
      expectActiveTab(document, "secondary", 0);
    } finally {
      window.close();
    }
  });
});

describe("generic table and Mermaid accessibility", () => {
  test.each(["ApiSurface", "DataModel", "Table"])("%s uses its first row as column headers", (type) => {
    const html = renderBlock({
      id: `${type.toLowerCase()}-test`,
      type,
      props: { title: `${type} test` },
      body: "Name | Type\nstatus | string",
    }, { staticMode: false });

    expect(html).toContain("<thead><tr><th scope=\"col\">Name</th><th scope=\"col\">Type</th></tr></thead>");
    expect(html).toContain("<tbody><tr><td>status</td><td>string</td></tr></tbody>");
  });

  test("generic tables remain valid with empty or header-only input", () => {
    const empty = renderBlock({
      id: "empty-table",
      type: "Table",
      props: { title: "Empty table" },
      body: "",
    }, { staticMode: false });
    const headerOnly = renderBlock({
      id: "header-only-table",
      type: "Table",
      props: { title: "Header-only table" },
      body: "Name | Type",
    }, { staticMode: false });

    expect(empty).toContain("<table><tbody></tbody></table>");
    expect(empty).not.toContain("<thead>");
    expect(headerOnly).toContain("<thead><tr><th scope=\"col\">Name</th><th scope=\"col\">Type</th></tr></thead><tbody></tbody>");
  });

  test.each([
    ["ApiSurface", "Endpoint | Method\n/api/state | POST | extra", 3, 2],
    ["DataModel", "Field | Type | Notes\nstatus | string", 2, 3],
    ["Table", "Name | Type\nstatus | string | extra", 3, 2],
  ])("%s rejects ragged row widths", (type, body, actualColumns, expectedColumns) => {
    expect(() => renderBlock({
      id: `${type.toLowerCase()}-ragged`,
      type,
      props: { title: `${type} ragged test` },
      body: String(body),
    }, { staticMode: false })).toThrow(
      `${type} '${type.toLowerCase()}-ragged' row 2 has ${actualColumns} columns; expected ${expectedColumns}`,
    );
  });

  test("diagram controls and viewport expose descriptive keyboard affordances", () => {
    const html = renderBlock({
      id: "keyboard-diagram",
      type: "ArchitectureDiagram",
      props: { title: "Keyboard diagram" },
      body: "flowchart LR\nA --> B",
    }, { staticMode: false });

    expect(html).toContain("aria-label=\"Zoom out\"");
    expect(html).toContain("aria-label=\"Reset zoom and position\"");
    expect(html).toContain("aria-label=\"Zoom in\"");
    expect(html).toContain("aria-label=\"Expand diagram\"");
    expect(html).toContain("tabindex=\"0\"");
    expect(html).toContain("aria-describedby=\"keyboard-diagram-instructions\"");
    expect(html).toContain("id=\"keyboard-diagram-instructions\"");
    expect(html).toContain("Use arrow keys to pan. Hold Ctrl or Command while scrolling to zoom");
  });

  test("focused diagram viewports pan through real focus and keyboard event dispatch", async () => {
    const browser = new Browser();
    const page = browser.newPage();
    try {
      page.content = renderBlock({
        id: "keyboard-runtime-diagram",
        type: "ArchitectureDiagram",
        props: { title: "Keyboard runtime diagram" },
        body: "flowchart LR\nA --> B",
      }, { staticMode: false });
      Object.assign(page.mainFrame.window, { Math, WeakMap });
      page.evaluate(staticPlanClientScript);
      const window = page.mainFrame.window;

      const viewport = queryHtml(window.document, ".mermaid-viewport");
      const canvas = queryHtml(window.document, ".mermaid-canvas");
      expect(viewport).not.toBeNull();
      expect(canvas).not.toBeNull();
      if (!viewport || !canvas) throw new Error("Rendered diagram is missing its viewport or canvas");

      viewport.focus();
      expect(window.document.activeElement).toBe(viewport);
      expect(canvas.style.transform).toBe("translate(0px, 0px) scale(1)");

      const right = new window.KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true });
      viewport.dispatchEvent(right);
      expect(right.defaultPrevented).toBe(true);
      expect(canvas.style.transform).toBe("translate(-40px, 0px) scale(1)");

      const down = new window.KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true });
      viewport.dispatchEvent(down);
      expect(down.defaultPrevented).toBe(true);
      expect(canvas.style.transform).toBe("translate(-40px, -40px) scale(1)");

      for (const modifier of ["altKey", "ctrlKey", "metaKey", "shiftKey"] as const) {
        const modifiedArrow = new window.KeyboardEvent("keydown", {
          key: "ArrowLeft",
          bubbles: true,
          cancelable: true,
          [modifier]: true,
        });
        viewport.dispatchEvent(modifiedArrow);
        expect(modifiedArrow.defaultPrevented).toBe(false);
        expect(canvas.style.transform).toBe("translate(-40px, -40px) scale(1)");
      }

      const unrelated = new window.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
      viewport.dispatchEvent(unrelated);
      expect(unrelated.defaultPrevented).toBe(false);
      expect(canvas.style.transform).toBe("translate(-40px, -40px) scale(1)");

      const input = window.document.createElement("input");
      viewport.appendChild(input);
      input.focus();
      expect(window.document.activeElement).toBe(input);
      const editableArrow = new window.KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true, cancelable: true });
      input.dispatchEvent(editableArrow);
      expect(editableArrow.defaultPrevented).toBe(false);
      expect(canvas.style.transform).toBe("translate(-40px, -40px) scale(1)");
    } finally {
      await browser.close();
    }
  });

  test("pointer drag, modified wheel zoom, and reset preserve expected default handling", async () => {
    const browser = new Browser();
    const page = browser.newPage();
    try {
      page.content = renderBlock({
        id: "interaction-diagram",
        type: "ArchitectureDiagram",
        props: { title: "Interaction diagram" },
        body: "flowchart LR\nA --> B",
      }, { staticMode: false });
      Object.assign(page.mainFrame.window, { Math, WeakMap });
      page.evaluate(staticPlanClientScript);
      const window = page.mainFrame.window;
      const viewport = queryHtml(window.document, ".mermaid-viewport");
      const canvas = queryHtml(window.document, ".mermaid-canvas");
      const reset = queryHtml(window.document, '[data-zoom="reset"]');
      if (!viewport || !canvas || !reset) throw new Error("Rendered diagram is missing interaction controls");
      Object.assign(viewport, { setPointerCapture() {} });

      const pointerDown = new window.PointerEvent("pointerdown", {
        pointerId: 1,
        clientX: 10,
        clientY: 20,
        bubbles: true,
        cancelable: true,
      });
      viewport.dispatchEvent(pointerDown);
      const pointerMove = new window.PointerEvent("pointermove", {
        pointerId: 1,
        clientX: 35,
        clientY: 55,
        bubbles: true,
        cancelable: true,
      });
      viewport.dispatchEvent(pointerMove);
      viewport.dispatchEvent(new window.PointerEvent("pointerup", { pointerId: 1, bubbles: true }));
      expect(pointerDown.defaultPrevented).toBe(false);
      expect(pointerMove.defaultPrevented).toBe(false);
      expect(canvas.style.transform).toBe("translate(25px, 35px) scale(1)");

      const plainWheel = new window.Event("wheel", { bubbles: true, cancelable: true });
      Object.defineProperty(plainWheel, "deltaY", { value: -1 });
      viewport.dispatchEvent(plainWheel);
      expect(plainWheel.defaultPrevented).toBe(false);
      expect(canvas.style.transform).toBe("translate(25px, 35px) scale(1)");

      const ctrlWheel = new window.Event("wheel", { bubbles: true, cancelable: true });
      Object.defineProperties(ctrlWheel, {
        ctrlKey: { value: true },
        metaKey: { value: false },
        deltaY: { value: -1 },
      });
      viewport.dispatchEvent(ctrlWheel);
      expect(ctrlWheel.defaultPrevented).toBe(true);
      expect(canvas.style.transform).toBe("translate(25px, 35px) scale(1.1)");

      reset.click();
      expect(canvas.style.transform).toBe("translate(0px, 0px) scale(1)");
      expect(reset.textContent).toBe("100%");

      const metaWheel = new window.Event("wheel", { bubbles: true, cancelable: true });
      Object.defineProperties(metaWheel, {
        ctrlKey: { value: false },
        metaKey: { value: true },
        deltaY: { value: 1 },
      });
      viewport.dispatchEvent(metaWheel);
      expect(metaWheel.defaultPrevented).toBe(true);
      expect(canvas.style.transform).toBe("translate(0px, 0px) scale(0.9)");
    } finally {
      await browser.close();
    }
  });

  test("expand opens rendered SVG using the deterministic Mermaid render id", async () => {
    const browser = new Browser();
    const page = browser.newPage();
    const writes: string[] = [];
    const renderIds: string[] = [];
    try {
      page.content = renderBlock({
        id: "expand-diagram",
        type: "ArchitectureDiagram",
        props: { title: "Expand diagram" },
        body: "flowchart LR\nA --> B",
      }, { staticMode: false });
      Object.assign(page.mainFrame.window, {
        Array,
        Math,
        String,
        WeakMap,
        mermaid: {
          initialize() {},
          render(id: string) {
            renderIds.push(id);
            return Promise.resolve({ svg: '<svg data-expanded="true"></svg>' });
          },
        },
        open() {
          return {
            document: {
              write(value: string) { writes.push(value); },
              close() {},
            },
          };
        },
      });
      page.evaluate(staticPlanClientScript);
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();

      queryHtml(page.mainFrame.window.document, "[data-expand]")?.click();
      expect(renderIds).toEqual(["ve-mermaid-expand-diagram"]);
      expect(writes).toHaveLength(1);
      expect(writes[0]).toContain('<svg data-expanded="true"></svg>');
      expect(writes[0]).toContain("<title>Muse diagram</title>");
    } finally {
      await browser.close();
    }
  });

  test("missing Mermaid runtime expands authored markup as inert source text", async () => {
    const browser = new Browser();
    const page = browser.newPage();
    const writes: string[] = [];
    const source = "flowchart LR\nA --> <img id=\"fallback-injection\" alt=\"injected fallback\">";
    try {
      page.content = renderBlock({
        id: "fallback-diagram",
        type: "ArchitectureDiagram",
        props: { title: "Fallback diagram" },
        body: source,
      }, { staticMode: false });
      Object.assign(page.mainFrame.window, {
        Math,
        WeakMap,
        open() {
          return {
            document: {
              write(value: string) { writes.push(value); },
              close() {},
            },
          };
        },
      });
      page.evaluate(staticPlanClientScript);

      const window = page.mainFrame.window;
      expect(window.document.querySelector(".mermaid-wrap")?.getAttribute("data-render-state")).toBe("missing-runtime");
      queryHtml(window.document, "[data-expand]")?.click();
      expect(writes).toHaveLength(1);
      expect(writes[0]).toContain("<pre");
      expect(writes[0]).toContain("&lt;img id=\"fallback-injection\" alt=\"injected fallback\"&gt;");
      expect(writes[0]).not.toContain("<img");
      expect(writes[0]).not.toContain("<svg");
    } finally {
      await browser.close();
    }
  });

  test("Mermaid errors preserve authored source without creating live markup", async () => {
    const browser = new Browser();
    const page = browser.newPage();
    const malformedSource = "flowchart LR\nA --> <img data-authored-error>";
    try {
      page.content = renderBlock({
        id: "malformed-runtime-diagram",
        type: "ArchitectureDiagram",
        props: { title: "Malformed runtime diagram" },
        body: malformedSource,
      }, { staticMode: false });
      Object.assign(page.mainFrame.window, {
        Array,
        Math,
        String,
        WeakMap,
        mermaid: {
          initialize() {},
          render(_id: string, source: string) {
            throw new Error(`Parse error near ${source}`);
          },
        },
      });
      page.evaluate(staticPlanClientScript);
      await Promise.resolve();
      await Promise.resolve();

      const window = page.mainFrame.window;
      const wrap = queryHtml(window.document, ".mermaid-wrap");
      const source = queryHtml(window.document, ".mermaid-source");
      const error = queryHtml(window.document, ".mermaid-error");
      expect(wrap?.getAttribute("data-render-state")).toBe("error");
      expect(source?.textContent?.trim()).toBe(malformedSource);
      expect(error?.textContent).toBe(`Parse error near ${malformedSource}`);
      expect(window.document.querySelector("[data-authored-error]")).toBeNull();
    } finally {
      await browser.close();
    }
  });

  test("theme transitions rerender Mermaid once with the stable theme while preserving transforms", async () => {
    const browser = new Browser();
    const page = browser.newPage();
    try {
      page.content = `<button type="button" data-theme-toggle><span data-theme-toggle-label></span></button>${renderBlock({
        id: "theme-runtime-diagram",
        type: "ArchitectureDiagram",
        props: { title: "Theme runtime diagram" },
        body: "flowchart LR\nA --> B",
      }, { staticMode: false })}`;
      const renderedColors: string[] = [];
      const pendingRenders: Array<() => void> = [];
      let initializedColor = "";
      Object.assign(page.mainFrame.window, {
        Array,
        Math,
        String,
        WeakMap,
        mermaid: {
          initialize(config: { themeVariables: { lineColor: string } }) {
            initializedColor = config.themeVariables.lineColor;
          },
          render() {
            const color = initializedColor;
            renderedColors.push(color);
            return new Promise<{ svg: string }>((resolve) => {
              pendingRenders.push(() => resolve({ svg: `<svg data-line-color="${color}"></svg>` }));
            });
          },
        },
      });
      const window = page.mainFrame.window;
      window.localStorage.setItem("ve-ip-theme", "light");
      const completeRender = async () => {
        await Promise.resolve();
        await Promise.resolve();
        expect(pendingRenders).toHaveLength(1);
        pendingRenders.shift()?.();
        await Promise.resolve();
        await Promise.resolve();
        await Promise.resolve();
      };
      page.evaluate(staticPlanClientScript);
      await completeRender();

      const toggle = queryHtml(window.document, "[data-theme-toggle]");
      const zoomIn = queryHtml(window.document, '[data-zoom="in"]');
      const canvas = queryHtml(window.document, ".mermaid-canvas");
      const source = queryHtml(window.document, ".mermaid-source");
      expect(toggle).not.toBeNull();
      expect(zoomIn).not.toBeNull();
      expect(canvas).not.toBeNull();
      expect(source).not.toBeNull();
      if (!toggle || !zoomIn || !canvas) throw new Error("Rendered diagram is missing theme or zoom controls");

      zoomIn.click();
      const transform = canvas.style.transform;
      expect(canvas.querySelector("svg")?.getAttribute("data-line-color")).toBe("#278195");

      toggle.click();
      await completeRender();
      expect(window.document.documentElement.dataset.theme).toBe("dark");
      expect(canvas.querySelector("svg")?.getAttribute("data-line-color")).toBe("#66b9c9");
      expect(canvas.style.transform).toBe(transform);

      toggle.click();
      await completeRender();
      expect(window.document.documentElement.dataset.theme).toBe("light");
      expect(canvas.querySelector("svg")?.getAttribute("data-line-color")).toBe("#278195");
      expect(canvas.style.transform).toBe(transform);

      toggle.click();
      toggle.click();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
      expect(pendingRenders).toHaveLength(0);
      expect(window.document.documentElement.dataset.theme).toBe("light");
      expect(canvas.querySelector("svg")?.getAttribute("data-line-color")).toBe("#278195");
      expect(canvas.style.transform).toBe(transform);
      expect(renderedColors).toEqual(["#278195", "#66b9c9", "#278195"]);
      expect(source?.textContent?.trim()).toBe("flowchart LR\nA --> B");
    } finally {
      await browser.close();
    }
  });
  test("embeds complete font notices in the single-file static export", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const { staticExportPath } = await renderPlanFolder(planDir);
      const staticHtml = await readFile(staticExportPath, "utf8");
      const shareScript = await readFile(join(repoRoot, "plugins", "Muse", "skills", "muse", "scripts", "share.sh"), "utf8");

      expect(staticHtml.match(/data:font\/woff2;base64,/g)).toHaveLength(Object.keys(expectedFontAssets).length);
      expect(staticHtml).not.toContain('url("/assets/');
      expect(staticHtml).toContain("<details");
      expect(staticHtml).toContain("Third-party font notices");

      for (const [notice, metadata] of Object.entries(expectedFontNotices)) {
        const noticeText = await readFile(join(fontAssetRoot, notice), "utf8");
        expect(staticHtml).toContain(escapeExpectedHtml(noticeText));
        expect(staticHtml).toContain(metadata.copyright.replaceAll("&", "&amp;"));
      }

      for (const [asset, metadata] of Object.entries(expectedFontAssets)) {
        expect(staticHtml).toContain(asset);
        expect(staticHtml).toContain(metadata.package);
        expect(staticHtml).toContain(metadata.version);
      }

      expect(shareScript).toContain('cp "$HTML_FILE" "$DEPLOY_DIR/index.html"');
      expect(shareScript).not.toMatch(/cp\s+(?:-[^\s]+\s+)*["']?\$HTML_FILE["']?\s+["']?\$DEPLOY_DIR\/assets/);
    });
  });

  test("renders the style guide as a searchable, copyable component explorer", async () => {
    await withFixture("component-library-showcase", async (planDir) => {
      const { indexPath, staticExportPath } = await renderPlanFolder(planDir);
      const indexHtml = await readFile(indexPath, "utf8");
      const staticHtml = await readFile(staticExportPath, "utf8");

      expect(indexHtml).toContain("data-component-explorer");
      expect(indexHtml).toContain("data-component-search");
      expect(indexHtml).toContain("data-component-filter");
      expect(indexHtml).toContain("data-component-results");
      expect(indexHtml).toContain("data-copy-mdx");
      expect(indexHtml).toContain("class=\"ve-ip-source\"");
      expect(indexHtml).toContain("navigator.clipboard");
      expect(staticHtml).toContain("data-component-explorer");
      const canonicalTypes = [...MDX_COMPONENT_NAMES].sort();
      const renderedTypes = Array.from(
        indexHtml.matchAll(/<section[^>]*data-component-category="[^"]+"[^>]*data-block-type="([^"]+)"/g),
        (match) => match[1],
      ).sort();
      const declaredCount = Number(indexHtml.match(/data-component-count="(\d+)"/)?.[1]);

      expect(renderedTypes).toEqual(canonicalTypes);
      expect(new Set(renderedTypes).size).toBe(MDX_COMPONENT_NAMES.length);
      expect(declaredCount).toBe(MDX_COMPONENT_NAMES.length);
      expect(indexHtml).toContain(`${MDX_COMPONENT_NAMES.length} examples · ${MDX_COMPONENT_NAMES.length} unique of canonical ${MDX_COMPONENT_NAMES.length}`);
      expect(indexHtml).toContain(`data-component-search-text="PlanSummary ${MDX_COMPONENT_META.PlanSummary.category} ${MDX_COMPONENT_META.PlanSummary.summary}"`);
      expect(indexHtml).toContain("Canonical denominator: MDX_COMPONENT_NAMES");

      for (const html of [indexHtml, staticHtml]) {
        expect(html).toContain(`<h2 id="component-explorer-title">Catalog</h2>`);
        expect(html).toContain(`aria-labelledby="summary-title"`);
        expect(html).toContain(`<h2 id="summary-title">Review Scenario</h2>`);
        expect(html).toContain(`aria-labelledby="component-table-title"`);
        expect(html).toContain(`<h2 id="component-table-title">QA / reference inventory</h2>`);
        expect(html).not.toMatch(/<strong>\d+\s*\/\s*\d+<\/strong><span>Review coverage/);
      }
    });
  });
  test("reports rendered and canonical inventory counts for partial and duplicate style guides", async () => {
    const cases = [
      {
        name: "partial",
        blocks: `<PlanSummary id="summary" title="Summary">\nPartial catalog.\n</PlanSummary>`,
        examples: 1,
        unique: 1,
      },
      {
        name: "duplicate",
        blocks: `<PlanSummary id="summary-a" title="First summary">\nFirst example.\n</PlanSummary>\n\n<PlanSummary id="summary-b" title="Second summary">\nSecond example.\n</PlanSummary>`,
        examples: 2,
        unique: 1,
      },
    ];

    for (const inventory of cases) {
      await withFixture("component-library-showcase", async (planDir) => {
        await writeFile(join(planDir, "plan.mdx"), `---\ntitle: ${inventory.name} component library\nkind: styleguide\nslug: ${inventory.name}-component-library\n---\n\n${inventory.blocks}\n`);
        const { indexPath, staticExportPath } = await renderPlanFolder(planDir);
        const htmlOutputs = [
          await readFile(indexPath, "utf8"),
          await readFile(staticExportPath, "utf8"),
        ];

        for (const html of htmlOutputs) {
          expect(html).toContain(`data-component-example-count="${inventory.examples}"`);
          expect(html).toContain(`data-component-count="${inventory.unique}"`);
          expect(html).toContain(`data-component-canonical-count="${MDX_COMPONENT_NAMES.length}"`);
          expect(html).toContain(`${inventory.examples} ${inventory.examples === 1 ? "example" : "examples"} · ${inventory.unique} unique of canonical ${MDX_COMPONENT_NAMES.length}`);
        }
      });
    }
  });
});

describe("interactive plan review state and handoff", () => {

  async function setReadinessPolicy(planDir: string): Promise<void> {
    const path = join(planDir, "plan.mdx");
    const source = await readFile(path, "utf8");
    await writeFile(
      path,
      source
        .replace("runtime | Which lightweight runtime should U2 choose? | freeform", "runtime | Which lightweight runtime should U2 choose? | freeform | required")
        .replace("schema | Schema validates", "schema | Schema validates | required")
        .replace("render | HTML renders", "render | HTML renders | advisory"),
    );
  }

  async function post(server: { port: number | undefined }, path: string, body: unknown): Promise<Response> {
    if (server.port === undefined) throw new Error("Test server did not bind a port");
    return fetch(`http://localhost:${server.port}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  }

  async function temporaryPublicationEntries(planDir: string): Promise<string[]> {
    const store = join(planDir, ".muse-review");
    const bundles = await readdir(join(store, "bundles"));
    const entries = await readdir(store);
    return [...bundles, ...entries].filter((entry) => entry.endsWith(".staging") || entry.endsWith(".pointer") || entry.includes(".restore"));
  }

  async function currentBundlePath(planDir: string): Promise<string> {
    const store = join(planDir, ".muse-review");
    return join(store, await readlink(join(store, "current")));
  }

  const canonicalId = "123e4567-e89b-42d3-a456-426614174000";

  async function replaceSymlink(path: string, target: string): Promise<void> {
    await rm(path);
    await fs.symlink(target, path);
  }

  test("serves complete hydration truth across approval and revision transitions", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      await setReadinessPolicy(planDir);
      await updateReviewState(planDir, {
        answers: { runtime: "Bun" },
        checklist: { schema: true },
      });
      await addComment(planDir, {
        id: "c-hydration",
        blockId: "summary",
        body: "Confirm this state reloads before approval.",
      });
      const server = await servePlan(planDir, 0);
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const stateUrl = `http://localhost:${server.port}/plan-state.json`;
        const commentsUrl = `http://localhost:${server.port}/comments.json`;

        expect(await (await fetch(stateUrl)).json()).toEqual({
          status: "draft",
          answers: { runtime: "Bun" },
          checklist: { schema: true },
          unresolvedCommentIds: ["c-hydration"],
        });
        expect(await (await fetch(commentsUrl)).json()).toEqual([
          expect.objectContaining({ id: "c-hydration", status: "open" }),
        ]);

        expect((await post(server, "/api/comments", { resolveId: "c-hydration" })).ok).toBe(true);
        const approvalResponse = await post(server, "/api/approve", { reviewer: "hydration-reviewer" });
        expect(approvalResponse.ok).toBe(true);
        const handoff = await approvalResponse.json();
        expect(handoff).toMatchObject({
          status: "approved",
          planSlug: "minimal-plan",
          approvedAt: expect.any(String),
          approvalDigest: expect.any(String),
        });

        expect(await (await fetch(stateUrl)).json()).toMatchObject({
          status: "approved",
          reviewer: "hydration-reviewer",
          approvedAt: handoff.approvedAt,
          approvalDigest: handoff.approvalDigest,
          answers: { runtime: "Bun" },
          checklist: { schema: true },
          unresolvedCommentIds: [],
        });

        const revisionResponse = await post(server, "/api/state", {
          status: "needs_revision",
          answers: { runtime: "Bun with Vite Plus" },
        });
        expect(revisionResponse.ok).toBe(true);
        expect(await (await fetch(stateUrl)).json()).toEqual({
          status: "needs_revision",
          answers: { runtime: "Bun with Vite Plus" },
          checklist: { schema: true },
          unresolvedCommentIds: [],
        });
      } finally {
        server.stop(true);
      }
    });
  });

  test("keeps review authority loading until interleaved hydration reads agree", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      await setReadinessPolicy(planDir);
      await updateReviewState(planDir, {
        answers: { runtime: "Bun" },
        checklist: { schema: true },
      });
      const staleState = await readReviewState(planDir);
      await addComment(planDir, {
        id: "c-interleaved-hydration",
        blockId: "summary",
        body: "Concurrent blocking comment.",
      });
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        let stateReads = 0;
        const secondStateRead = Promise.withResolvers<void>();
        const coherentStateReleased = Promise.withResolvers<void>();
        const clientFetch: ClientFetch = async (url, init) => {
          const requestUrl = new URL(url, baseUrl);
          if (requestUrl.pathname === "/plan-state.json") {
            stateReads += 1;
            if (stateReads === 1) return Response.json(staleState);
            if (stateReads === 2) {
              secondStateRead.resolve();
              await coherentStateReleased.promise;
            }
          }
          return fetch(requestUrl, init);
        };

        const tracker = trackClientFetch(baseUrl, clientFetch);
        window = installReviewClient(html, baseUrl, tracker.fetch);
        await settleClientRequests(tracker, 3);
        expect(window.document.body.dataset.reviewAuthority).toBe("loading");
        expect(window.document.querySelector("[data-approve-plan]")?.hasAttribute("disabled")).toBe(true);

        await secondStateRead.promise;
        coherentStateReleased.resolve();
        await settleClientRequests(tracker, 6);
        expect(window.document.body.dataset.reviewAuthority).toBe("ready");

        expect(window.document.querySelector("[data-review-comments]")?.textContent).toContain("Concurrent blocking comment. — Blocking");
        expect(window.document.querySelector("[data-approval-readiness]")?.textContent).toBe("Not ready: 1 unresolved blocking comment.");
        expect(window.document.querySelector("[data-approval-readiness]")?.getAttribute("data-ready")).toBe("false");
        expect(window.document.querySelector("[data-approve-plan]")?.hasAttribute("disabled")).toBe(true);
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("rejects stale ready state when a required answer changed without changing comments", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      await setReadinessPolicy(planDir);
      await updateReviewState(planDir, {
        answers: { runtime: "Bun" },
        checklist: { schema: true },
      });
      const staleState = await readReviewState(planDir);
      const staleGeneration = (await readlink(join(planDir, ".muse-review", "current"))).split("/").at(-1)!;
      await updateReviewState(planDir, { answers: { runtime: "" } });
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        let stateReads = 0;
        const secondStateRead = Promise.withResolvers<void>();
        const coherentStateReleased = Promise.withResolvers<void>();
        const clientFetch: ClientFetch = async (url, init) => {
          const requestUrl = new URL(url, baseUrl);
          if (requestUrl.pathname === "/plan-state.json") {
            stateReads += 1;
            if (stateReads === 1) {
              return Response.json(staleState, {
                headers: { "x-muse-review-generation": staleGeneration },
              });
            }
            if (stateReads === 2) {
              secondStateRead.resolve();
              await coherentStateReleased.promise;
            }
          }
          return fetch(requestUrl, init);
        };

        const tracker = trackClientFetch(baseUrl, clientFetch);
        window = installReviewClient(html, baseUrl, tracker.fetch);
        await settleClientRequests(tracker, 3);
        expect(window.document.body.dataset.reviewAuthority).toBe("loading");
        expect(window.document.querySelector("[data-approve-plan]")?.hasAttribute("disabled")).toBe(true);

        await secondStateRead.promise;
        coherentStateReleased.resolve();
        await settleClientRequests(tracker, 6);
        expect(window.document.body.dataset.reviewAuthority).toBe("ready");

        const readiness = window.document.querySelector("[data-approval-readiness]");
        expect(readiness?.textContent).toBe("Not ready: 1 required value missing.");
        expect(readiness?.getAttribute("data-ready")).toBe("false");
        expect(window.document.querySelector("[data-approve-plan]")?.hasAttribute("disabled")).toBe(true);
        const approvalResponse = await post(server, "/api/approve", { reviewer: "stale-answer-contract" });
        expect(approvalResponse.status).toBe(422);
        expect(await approvalResponse.text()).toMatch(/required question 'runtime' must be answered/i);
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("retries failed answer and checklist writes and reconciles coherent server truth", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      await updateReviewState(planDir, {
        answers: { runtime: "Committed runtime" },
        checklist: { schema: false },
      });
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        let answerWrites = 0;
        let checklistWrites = 0;
        const clientFetch: ClientFetch = async (url, init) => {
          const requestUrl = new URL(url, baseUrl);
          if (requestUrl.pathname === "/api/state" && init?.method === "POST") {
            const patch = JSON.parse(String(init.body)) as Partial<ReviewState>;
            if (patch.answers && answerWrites++ === 0) {
              return new Response("Injected answer write failure", { status: 503 });
            }
            if (patch.checklist && checklistWrites++ === 0) {
              return new Response("Injected checklist write failure", { status: 503 });
            }
          }
          return fetch(requestUrl, init);
        };
        const tracker = trackClientFetch(baseUrl, clientFetch);
        window = installReviewClient(await (await fetch(baseUrl)).text(), baseUrl, tracker.fetch);
        await settleClientRequests(tracker, 4);

        const answer = window.document.querySelector('[data-plan-questions] input[name="runtime"]') as HappyHTMLInputElement;
        const answerFeedback = queryHtml(window.document, '[data-persistence-key="answer:runtime"]')!;
        answer.value = "Retried runtime";
        answer.dispatchEvent(new window.Event("change", { bubbles: true }));
        expect(answerFeedback.dataset.persistenceState).toBe("pending");
        expect(answerFeedback.querySelector("[data-persistence-message]")?.textContent).toBe("Saving…");

        await settleClientRequests(tracker, 7);
        expect(answer.value).toBe("Committed runtime");
        expect((await readReviewState(planDir)).answers.runtime).toBe("Committed runtime");
        expect(answerFeedback.querySelector("[data-persistence-message]")?.textContent).toContain("Injected answer write failure");
        expect(queryHtml(window.document, '[data-persistence-key="answer:runtime"] [data-persistence-retry]')?.hidden).toBe(false);

        await addComment(planDir, {
          id: "c-concurrent-retry",
          blockId: "summary",
          body: "Concurrent blocker added before retry.",
        });
        clickReviewControl(window, '[data-persistence-key="answer:runtime"] [data-persistence-retry]');
        expect(answerFeedback.dataset.persistenceState).toBe("pending");
        await settleClientRequests(tracker, 10);
        expect((await readReviewState(planDir)).answers.runtime).toBe("Retried runtime");
        expect(answer.value).toBe("Retried runtime");
        expect(window.document.querySelector("[data-review-comments]")?.textContent).toContain("Concurrent blocker added before retry. — Blocking");
        expect(window.document.querySelector("[data-approval-readiness]")?.textContent).toContain("1 unresolved blocking comment");

        const checklist = window.document.querySelector('[data-checklist-id="schema"]') as HappyHTMLInputElement;
        const checklistFeedback = queryHtml(window.document, '[data-persistence-key="checklist:schema"]')!;
        checklist.checked = true;
        checklist.dispatchEvent(new window.Event("change", { bubbles: true }));
        expect(checklistFeedback.dataset.persistenceState).toBe("pending");
        expect(checklistFeedback.querySelector("[data-persistence-message]")?.textContent).toBe("Saving…");

        await settleClientRequests(tracker, 13);
        expect(checklist.checked).toBe(false);
        expect((await readReviewState(planDir)).checklist.schema).toBe(false);
        expect(checklistFeedback.querySelector("[data-persistence-message]")?.textContent).toContain("Injected checklist write failure");
        expect(queryHtml(window.document, '[data-persistence-key="checklist:schema"] [data-persistence-retry]')?.hidden).toBe(false);

        clickReviewControl(window, '[data-persistence-key="checklist:schema"] [data-persistence-retry]');
        expect(checklistFeedback.dataset.persistenceState).toBe("pending");
        await settleClientRequests(tracker, 16);
        expect((await readReviewState(planDir)).checklist.schema).toBe(true);
        expect(checklist.checked).toBe(true);
        expect(answerWrites).toBe(2);
        expect(checklistWrites).toBe(2);
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("updates the review sync banner after every canonical mutation", async () => {
    await withFixture("component-library-showcase", async (planDir) => {
      await updateReviewState(planDir, {
        answers: { palette: "Keep the restrained palette." },
        checklist: { "all-components": true },
      });
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);
        window = installReviewClient(html, baseUrl, tracker.fetch, () => "Canonical blocker");
        const detail = () => window?.document.querySelector("[data-review-sync-detail]")?.textContent;
        await settleClientRequests(tracker, 4);
        expect(detail()).toBe("Draft · 0 unresolved blocking comments");

        clickReviewControl(window, '[data-comment-anchor="component-anchor"]');
        await settleClientRequests(tracker, 7);
        expect(detail()).toBe("Draft · 1 unresolved blocking comment");

        clickReviewControl(window, "[data-resolve-comment]");
        await settleClientRequests(tracker, 10);
        expect(detail()).toBe("Draft · 0 unresolved blocking comments");

        clickReviewControl(window, "[data-needs-revision]");
        await settleClientRequests(tracker, 13);
        expect(detail()).toBe("Needs Revision · 0 unresolved blocking comments");

        clickReviewControl(window, "[data-approve-plan]");
        await settleClientRequests(tracker, 16);
        expect(detail()).toBe("Approved · 0 unresolved blocking comments");
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("keeps visible readiness aligned with the approval 422 gate", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      await setReadinessPolicy(planDir);
      await updateReviewState(planDir, {
        answers: { runtime: "Bun" },
        checklist: { schema: true },
      });
      await addComment(planDir, {
        id: "c-approval-gate",
        blockId: "summary",
        body: "Block approval.",
      });
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const tracker = trackClientFetch(baseUrl);
        window = installReviewClient(await (await fetch(baseUrl)).text(), baseUrl, tracker.fetch);
        await settleClientRequests(tracker, 4);
        expect(window.document.body.dataset.reviewAuthority).toBe("ready");

        const readiness = window.document.querySelector("[data-approval-readiness]");
        expect(readiness?.getAttribute("data-ready")).toBe("false");
        expect(readiness?.textContent).toBe("Not ready: 1 unresolved blocking comment.");
        expect(window.document.querySelector("[data-approve-plan]")?.hasAttribute("disabled")).toBe(true);
        const response = await post(server, "/api/approve", { reviewer: "browser-contract" });
        expect(response.status).toBe(422);
        expect(await response.text()).toMatch(/unresolved blocking comments/i);
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("persists review values and treats durable open comments as authoritative", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      await updateReviewState(planDir, {
        answers: { runtime: "Use the local Vite Plus bridge with Bun." },
        checklist: { schema: true, render: true },
        unresolvedCommentIds: ["stale-cache-entry"],
      });
      expect((await readReviewState(planDir)).unresolvedCommentIds).toEqual([]);

      const comment = await addComment(planDir, {
        id: "c-review-scope",
        blockId: "summary",
        body: "Clarify whether approval is local-only before handoff.",
      });
      expect(comment.status).toBe("open");
      expect((await readReviewState(planDir)).unresolvedCommentIds).toEqual(["c-review-scope"]);
      await expect(approvePlan(planDir, "tester")).rejects.toThrow(/unresolved blocking comments/i);

      const resolvedComments = await resolveComment(planDir, "c-review-scope");
      expect(resolvedComments[0]).toMatchObject({ id: "c-review-scope", status: "resolved" });
      expect(await readComments(planDir)).toEqual(resolvedComments);
      expect((await readReviewState(planDir)).unresolvedCommentIds).toEqual([]);
    });
  });

  test("keeps an approved generation byte-identical across repeated and concurrent resolution", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const id = "c-idempotent-resolution";
      await addComment(planDir, { id, blockId: "summary", body: "Resolve once before approval." });
      const [resolved] = await resolveComment(planDir, id);
      const handoff = await approvePlan(planDir, "tester");
      const store = join(planDir, ".muse-review");
      const pointer = join(store, "current");
      const committedTarget = await readlink(pointer);
      const bundle = join(store, committedTarget);
      const files = ["plan-state.json", "comments.json", "agent-handoff.json", "agent-handoff.md"];
      const committedBytes = await Promise.all(files.map((file) => readFile(join(bundle, file))));

      const [first, second] = await Promise.all([
        resolveComment(planDir, id),
        resolveComment(planDir, id),
      ]);

      expect(first).toEqual(second);
      expect(first[0]?.resolvedAt).toBe(resolved.resolvedAt);
      expect(await readlink(pointer)).toBe(committedTarget);
      const currentBytes = await Promise.all(files.map((file) => readFile(join(bundle, file))));
      expect(currentBytes).toEqual(committedBytes);
      expect(await readReviewState(planDir)).toMatchObject({
        status: "approved",
        approvedAt: handoff.approvedAt,
        approvalDigest: handoff.approvalDigest,
      });
      expect(JSON.parse(await readPublishedArtifact(planDir, "agent-handoff.json"))).toEqual(handoff);
    });
  });

  test("replays comment creation without changing the committed snapshot", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const input = {
        id: "c-stable-request",
        blockId: "summary",
        anchor: "scope",
        body: "Keep this comment exactly once.",
      };
      const first = await addComment(planDir, input);
      const store = join(planDir, ".muse-review");
      const pointer = join(store, "current");
      const committedTarget = await readlink(pointer);
      const committedBytes = await Promise.all(
        ["plan-state.json", "comments.json"].map((file) => readFile(join(store, committedTarget, file))),
      );

      const [sequential, concurrentA, concurrentB] = await Promise.all([
        addComment(planDir, input),
        addComment(planDir, input),
        addComment(planDir, input),
      ]);

      expect(sequential).toEqual(first);
      expect(concurrentA).toEqual(first);
      expect(concurrentB).toEqual(first);
      expect(await readComments(planDir)).toEqual([first]);
      expect(await readlink(pointer)).toBe(committedTarget);
      expect(await Promise.all(
        ["plan-state.json", "comments.json"].map((file) => readFile(join(store, committedTarget, file))),
      )).toEqual(committedBytes);
      await expect(addComment(planDir, { ...input, body: "Different payload." })).rejects.toMatchObject({
        failure: "conflict",
      });
      expect(await readlink(pointer)).toBe(committedTarget);
    });
  });


  test("validates comment payloads at the exported state-store boundary", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      for (const input of [
        { blockId: "", body: "Body" },
        { blockId: "summary", body: "" },
        { blockId: "summary", body: "Body", anchor: "" },
        { blockId: "missing-block", body: "Body" },
      ]) {
        await expect(addComment(planDir, input)).rejects.toThrow(/blockId|body|anchor|block/i);
      }
      expect(await readComments(planDir)).toEqual([]);
    });
  });

  test("rejects noncanonical or reversed comment timestamps", async () => {
    for (const timestamps of [
      { createdAt: "2026-07-01" },
      { createdAt: "2026-07-01T12:00:00.000Z", resolvedAt: "2026-07-01T11:59:59.999Z" },
      { createdAt: "2026-07-01T12:00:00Z", resolvedAt: "2026-07-01T12:00:01.000Z" },
    ]) {
      await withFixture("minimal-plan", async (planDir) => {
        await writeFile(join(planDir, "comments.json"), JSON.stringify([{
          id: "c-invalid-time",
          blockId: "summary",
          body: "Timestamp validation",
          status: timestamps.resolvedAt ? "resolved" : "open",
          ...timestamps,
        }]));
        await expect(readComments(planDir)).rejects.toThrow(/timestamp|resolved/i);
      });
    }
  });

  test("serializes state mutations across processes without losing either revision", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const worker = join(repoRoot, "tests", "helpers", "review-state-writer.ts");
      const first = Bun.spawn([process.execPath, worker, planDir, "first", "one"], { cwd: repoRoot, stderr: "pipe" });
      const second = Bun.spawn([process.execPath, worker, planDir, "second", "two"], { cwd: repoRoot, stderr: "pipe" });
      const exitCodes = await Promise.all([first.exited, second.exited]);
      if (exitCodes[0] !== 0) throw new Error(await new Response(first.stderr).text());
      if (exitCodes[1] !== 0) throw new Error(await new Response(second.stderr).text());

      expect((await readReviewState(planDir)).answers).toMatchObject({ first: "one", second: "two" });
    });
  });

  test("validates required, advisory, omitted, scalar, array, checklist, and canvas readiness", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      await setReadinessPolicy(planDir);
      await writeFile(join(planDir, "canvas.mdx"), `<QuestionForm id="canvas-questions">\ncanvas-owner | Who owns the canvas? | freeform | required\n</QuestionForm>`);
      await updateReviewState(planDir, {
        answers: { runtime: [" "], "canvas-owner": " " },
        checklist: { schema: false, render: false },
      });

      await expect(approvePlan(planDir, "tester")).rejects.toThrow(/^(?=[\s\S]*runtime)(?=[\s\S]*schema)(?=[\s\S]*canvas-owner)/);
      await updateReviewState(planDir, {
        answers: { runtime: [" ", "Use Bun."], "canvas-owner": "Design team" },
        checklist: { schema: true },
      });
      const handoff = await approvePlan(planDir, "tester");

      expect(handoff.answers.runtime).toEqual([" ", "Use Bun."]);
      expect(await readReviewState(planDir)).toMatchObject({ status: "approved", reviewer: "tester" });
      expect(JSON.parse(await readFile(join(planDir, "agent-handoff.json"), "utf8"))).toEqual(handoff);
      expect(await readFile(join(planDir, "agent-handoff.md"), "utf8")).toContain(`Approved: ${handoff.approvedAt}`);
    });

    await withFixture("minimal-plan", async (planDir) => {
      const handoff = await approvePlan(planDir, "implicit-advisory");
      expect(handoff.status).toBe("approved");
    });
  });

  test("rejects malformed readiness grammar, blank or duplicate IDs, and invalid runtime values", async () => {
    const invalidLines = [
      "runtime | Prompt | required",
      "runtime | Prompt | freeform |",
      "runtime | Prompt | freeform | required | trailing",
      " | Prompt | freeform | required",
    ];
    for (const line of invalidLines) {
      await withFixture("minimal-plan", async (planDir) => {
        const path = join(planDir, "plan.mdx");
        const source = await readFile(path, "utf8");
        await writeFile(path, source.replace("runtime | Which lightweight runtime should U2 choose? | freeform", line));
        await expect(loadPlanFolder(planDir)).rejects.toThrow(/invalid|blank|required field|field count|mode field/i);
      });
    }

    await withFixture("minimal-plan", async (planDir) => {
      await writeFile(join(planDir, "canvas.mdx"), `<Checklist id="canvas-checks">\nschema | Duplicate across documents | required\n</Checklist>`);
      await expect(loadPlanFolder(planDir)).rejects.toThrow(/Duplicate readiness item id 'schema'/);
    });

    await withFixture("minimal-plan", async (planDir) => {
      await writeFile(join(planDir, "plan-state.json"), JSON.stringify({
        status: "in_review",
        answers: { runtime: ["valid", 42] },
        checklist: {},
        unresolvedCommentIds: [],
      }));
      await expect(readReviewState(planDir)).rejects.toThrow(/string or string array/);
    });
  });

  test("migrates missing and mixed legacy artifacts fail-closed behind compatibility paths", async () => {
    for (const existingArtifact of [undefined, "agent-handoff.json", "agent-handoff.md", "both"] as const) {
      await withFixture("minimal-plan", async (planDir) => {
        await writeFile(join(planDir, "plan-state.json"), JSON.stringify({
          status: "approved",
          approvedAt: "2026-07-01T12:00:00.000Z",
          reviewer: "legacy",
          answers: {},
          checklist: {},
          unresolvedCommentIds: [],
        }));
        if (existingArtifact === "both") {
          await writeFile(join(planDir, "agent-handoff.json"), "{}");
          await writeFile(join(planDir, "agent-handoff.md"), "# mismatched");
        } else if (existingArtifact) {
          await writeFile(join(planDir, existingArtifact), existingArtifact.endsWith(".json") ? "{}" : "# stale");
        }

        expect((await readReviewState(planDir)).status).toBe("needs_revision");
        expect(await Bun.file(join(planDir, "agent-handoff.json")).exists()).toBe(false);
        expect(await Bun.file(join(planDir, "agent-handoff.md")).exists()).toBe(false);
        expect(await readlink(join(planDir, "plan-state.json"))).toBe(".muse-review/current/plan-state.json");
        expect(await temporaryPublicationEntries(planDir)).toEqual([]);
      });
    }
  });

  test("rejects a semantically contradictory legacy handoff pair", async () => {
    let approvedState: ReviewState | undefined;
    let handoffJson = "";
    let handoffMarkdown = "";
    await withFixture("minimal-plan", async (sourceDir) => {
      await approvePlan(sourceDir, "source-reviewer");
      approvedState = await readReviewState(sourceDir);
      handoffJson = await readFile(join(sourceDir, "agent-handoff.json"), "utf8");
      handoffMarkdown = `${await readFile(join(sourceDir, "agent-handoff.md"), "utf8")}\nContradictory trailing approval claim.\n`;
    });

    await withFixture("minimal-plan", async (planDir) => {
      await writeFile(join(planDir, "plan-state.json"), JSON.stringify(approvedState));
      await writeFile(join(planDir, "agent-handoff.json"), handoffJson);
      await writeFile(join(planDir, "agent-handoff.md"), handoffMarkdown);
      expect((await readReviewState(planDir)).status).toBe("needs_revision");
      await expect(readPublishedArtifact(planDir, "agent-handoff.json")).rejects.toThrow();
      await expect(readPublishedArtifact(planDir, "agent-handoff.md")).rejects.toThrow();
    });
  });

  test("restores every legacy root path when compatibility installation fails", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const legacyState = `${JSON.stringify({ status: "in_review", answers: {}, checklist: {}, unresolvedCommentIds: [] }, null, 2)}\n`;
      const legacyComments = "[]\n";
      await writeFile(join(planDir, "plan-state.json"), legacyState);
      await writeFile(join(planDir, "comments.json"), legacyComments);
      const originalSymlink = fs.symlink;
      spyOn(fs, "symlink").mockImplementation(async (target, path, type) => {
        if (String(path) === join(planDir, "comments.json")) throw new Error("compatibility link failure");
        return originalSymlink(target, path, type);
      });

      await expect(readReviewState(planDir)).rejects.toThrow("compatibility link failure");
      expect((await lstat(join(planDir, "plan-state.json"))).isFile()).toBe(true);
      expect((await lstat(join(planDir, "comments.json"))).isFile()).toBe(true);
      expect(await readFile(join(planDir, "plan-state.json"), "utf8")).toBe(legacyState);
      expect(await readFile(join(planDir, "comments.json"), "utf8")).toBe(legacyComments);
    });
  });

  test("retries failed compatibility migration from the latest legacy bytes", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const statePath = join(planDir, "plan-state.json");
      await writeFile(statePath, `${JSON.stringify({
        status: "in_review",
        answers: { operator: "before failure" },
        checklist: {},
        unresolvedCommentIds: [],
      }, null, 2)}\n`);
      await writeFile(join(planDir, "comments.json"), "[]\n");
      const originalSymlink = fs.symlink;
      spyOn(fs, "symlink").mockImplementation(async (target, path, type) => {
        if (String(path) === join(planDir, "comments.json")) throw new Error("compatibility link failure");
        return originalSymlink(target, path, type);
      });

      await expect(readReviewState(planDir)).rejects.toThrow("compatibility link failure");
      mock.restore();
      await writeFile(statePath, `${JSON.stringify({
        status: "in_review",
        answers: { operator: "latest edit" },
        checklist: {},
        unresolvedCommentIds: [],
      }, null, 2)}\n`);

      expect((await readReviewState(planDir)).answers.operator).toBe("latest edit");
    });
  });

  test("abandons and retries a migration candidate when legacy bytes change before replacement", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const statePath = join(planDir, "plan-state.json");
      const state = {
        status: "in_review",
        answers: { operator: "captured" },
        checklist: {},
        unresolvedCommentIds: [],
      };
      await writeFile(statePath, `${JSON.stringify(state, null, 2)}\n`);
      await writeFile(join(planDir, "comments.json"), "[]\n");
      const originalRename = fs.rename;
      let raced = false;
      spyOn(fs, "rename").mockImplementation(async (from, to) => {
        if (!raced && String(from) === statePath && String(to).endsWith(".legacy")) {
          raced = true;
          await writeFile(statePath, `${JSON.stringify({ ...state, answers: { operator: "concurrent edit" } }, null, 2)}\n`);
        }
        return originalRename(from, to);
      });

      expect((await readReviewState(planDir)).answers.operator).toBe("concurrent edit");
      expect(await readlink(statePath)).toBe(".muse-review/current/plan-state.json");
      expect(await temporaryPublicationEntries(planDir)).toEqual([]);
    });
  });
  test("retries when an operator creates a compatibility successor in the final install window", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const statePath = join(planDir, "plan-state.json");
      const captured = {
        status: "in_review",
        answers: { operator: "captured" },
        checklist: {},
        unresolvedCommentIds: [],
      };
      const successor = { ...captured, answers: { operator: "final-window successor" } };
      await writeFile(statePath, `${JSON.stringify(captured, null, 2)}\n`);
      const originalSymlink = fs.symlink;
      let raced = false;
      spyOn(fs, "symlink").mockImplementation(async (target, path, type) => {
        if (!raced && String(path) === statePath) {
          raced = true;
          await writeFile(statePath, `${JSON.stringify(successor, null, 2)}\n`, { flag: "wx" });
        }
        return originalSymlink(target, path, type);
      });

      expect((await readReviewState(planDir)).answers.operator).toBe("final-window successor");
      expect(await readlink(statePath)).toBe(".muse-review/current/plan-state.json");
    });
  });

  test("rolls back current and compatibility paths when marker publication fails after writing", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const statePath = join(planDir, "plan-state.json");
      const legacyState = `${JSON.stringify({
        status: "in_review",
        answers: { retained: "legacy" },
        checklist: {},
        unresolvedCommentIds: [],
      }, null, 2)}\n`;
      await writeFile(statePath, legacyState);
      const marker = join(planDir, ".muse-review", "initialized");
      const originalWriteFile = fs.writeFile;
      spyOn(fs, "writeFile").mockImplementation(async (path, data, options) => {
        const result = await originalWriteFile(path, data, options);
        if (String(path) === marker) throw new Error("marker publication failure");
        return result;
      });

      await expect(readReviewState(planDir)).rejects.toThrow("marker publication failure");

      expect(await readFile(statePath, "utf8")).toBe(legacyState);
      expect((await lstat(statePath)).isFile()).toBe(true);
      await expect(lstat(join(planDir, ".muse-review", "current"))).rejects.toThrow();
      await expect(lstat(marker)).rejects.toThrow();
    });
  });

  test("does not overwrite an operator successor created during compatibility rollback", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const statePath = join(planDir, "plan-state.json");
      const commentsPath = join(planDir, "comments.json");
      const legacyState = `${JSON.stringify({
        status: "in_review",
        answers: { retained: "legacy" },
        checklist: {},
        unresolvedCommentIds: [],
      }, null, 2)}\n`;
      const operatorState = `${JSON.stringify({
        status: "in_review",
        answers: { operator: "rollback successor" },
        checklist: {},
        unresolvedCommentIds: [],
      }, null, 2)}\n`;
      await writeFile(statePath, legacyState);
      await writeFile(commentsPath, "[]\n");
      const originalRename = fs.rename;
      const originalSymlink = fs.symlink;
      let raced = false;
      spyOn(fs, "rename").mockImplementation(async (from, to) => {
        const result = await originalRename(from, to);
        if (!raced && String(from) === statePath && String(to).endsWith(".rollback")) {
          raced = true;
          await writeFile(statePath, operatorState, { flag: "wx" });
        }
        return result;
      });
      spyOn(fs, "symlink").mockImplementation(async (target, path, type) => {
        if (String(path) === commentsPath) throw new Error("force compatibility rollback");
        return originalSymlink(target, path, type);
      });

      await expect(readReviewState(planDir)).rejects.toThrow(/rollback was incomplete|ambiguous generations/i);

      expect(await readFile(statePath, "utf8")).toBe(operatorState);
    });
  });


  test("rejects a missing current handoff half before serving state or artifacts", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      await approvePlan(planDir, "tester");
      const current = join(planDir, ".muse-review", "current");
      await rm(join(planDir, ".muse-review", await readlink(current), "agent-handoff.md"));

      await expect(readReviewState(planDir)).rejects.toThrow(/coherent|handoff/i);
      await expect(readPublishedArtifact(planDir, "agent-handoff.json")).rejects.toThrow();
      await expect(readPublishedArtifact(planDir, "agent-handoff.md")).rejects.toThrow();
    });
  });
  test("never serves JSON-only or Markdown-only handoff tampering", async () => {
    for (const tamperedFile of ["agent-handoff.json", "agent-handoff.md"] as const) {
      await withFixture("minimal-plan", async (planDir) => {
        await approvePlan(planDir, "tester");
        const bundle = await currentBundlePath(planDir);
        const tamperedPath = join(bundle, tamperedFile);
        if (tamperedFile === "agent-handoff.json") {
          const handoff = JSON.parse(await readFile(tamperedPath, "utf8")) as AgentHandoff;
          await writeFile(tamperedPath, `${JSON.stringify({ ...handoff, planSlug: "forged-plan" }, null, 2)}\n`);
        } else {
          const markdown = await readFile(tamperedPath, "utf8");
          await writeFile(tamperedPath, `${markdown}\nforged-plan\n`);
        }

        for (const artifact of ["agent-handoff.json", "agent-handoff.md"] as const) {
          await expect(readPublishedArtifact(planDir, artifact)).rejects.toThrow(/coherent approved handoff/i);
        }

        const server = await servePlan(planDir, 0);
        try {
          for (const artifact of ["agent-handoff.json", "agent-handoff.md"] as const) {
            const response = await fetch(`http://localhost:${server.port}/${artifact}`);
            expect(response.status).toBe(404);
            expect(await response.text()).not.toContain("forged-plan");
          }
        } finally {
          server.stop(true);
        }
      });
    }
  });


  test("removes a completed bundle left unreachable by failed pointer publication", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      await approvePlan(planDir, "tester");
      await readReviewState(planDir);
      const store = join(planDir, ".muse-review");
      const pointer = join(store, "current");
      const currentIdentity = (await readlink(pointer)).split("/").at(-1);
      if (!currentIdentity) throw new Error("Current bundle identity is missing");
      const originalRename = fs.rename;
      const originalRm = fs.rm;
      spyOn(fs, "rename").mockImplementation(async (from, to) => {
        if (String(to) === pointer) throw new Error("pointer failure");
        return originalRename(from, to);
      });
      spyOn(fs, "rm").mockImplementation(async (path, options) => {
        if (String(path).includes("/bundles/") && !String(path).endsWith(".staging") && !String(path).endsWith(String(currentIdentity))) {
          throw new Error("bundle cleanup failure");
        }
        return originalRm(path, options);
      });

      await expect(approvePlan(planDir, "faulted")).rejects.toThrow("pointer failure");
      expect((await readdir(join(store, "bundles"))).length).toBeGreaterThan(1);
      mock.restore();
      await readReviewState(planDir);
      expect(await readdir(join(store, "bundles"))).toEqual([currentIdentity]);
    });
  });

  test("rejects noncanonical current targets before cleanup without touching bundles", async () => {
    const invalidTargets = [
      "bundles/..",
      "../bundles/123e4567-e89b-42d3-a456-426614174000",
      "/tmp/123e4567-e89b-42d3-a456-426614174000",
      "bundles/123e4567-e89b-42d3-a456-426614174000/extra",
      "bundles/123e4567-e89b-42d3-a456-426614174000.json",
      "bundles/not-a-generated-id",
    ];
    for (const target of invalidTargets) {
      await withFixture("minimal-plan", async (planDir) => {
        await approvePlan(planDir, "tester");
        const store = join(planDir, ".muse-review");
        const current = join(store, "current");
        const bundlesBefore = await readdir(join(store, "bundles"));
        await replaceSymlink(current, target);

        await expect(readReviewState(planDir)).rejects.toThrow(/Invalid current review bundle target/);
        expect(await readlink(current)).toBe(target);
        expect(await readdir(join(store, "bundles"))).toEqual(bundlesBefore);
      });
    }
  });

  test("reads canonical current targets represented with Windows separators", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      await approvePlan(planDir, "tester");
      const current = join(planDir, ".muse-review", "current");
      const target = await readlink(current);
      await replaceSymlink(current, target.replace("/", "\\"));

      expect((await readReviewState(planDir)).status).toBe("approved");
    });
  });

  test("rejects symlinked bundle members before reading them", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      await approvePlan(planDir, "tester");
      const bundle = await currentBundlePath(planDir);
      const outside = join(planDir, "outside-state.json");
      await writeFile(outside, "{}");
      await rm(join(bundle, "plan-state.json"));
      await fs.symlink(outside, join(bundle, "plan-state.json"));

      await expect(readReviewState(planDir)).rejects.toThrow(/regular non-symlink|regular file/i);
      expect(await readFile(outside, "utf8")).toBe("{}");
    });
  });

  test("rejects symlinked review-store ancestors without touching external sentinels", async () => {
    for (const ancestor of ["store", "bundles"] as const) {
      await withFixture("minimal-plan", async (planDir) => {
        const external = await mkdtemp(join(tmpdir(), "ve-ip-external-store-"));
        const sentinel = join(external, "sentinel.txt");
        try {
          await writeFile(sentinel, "operator-owned\n");
          if (ancestor === "store") {
            await fs.symlink(external, join(planDir, ".muse-review"));
          } else {
            await readReviewState(planDir);
            const bundles = join(planDir, ".muse-review", "bundles");
            await rm(bundles, { recursive: true });
            await fs.symlink(external, bundles);
          }

          await expect(readReviewState(planDir)).rejects.toThrow(/non-symlink|bundles root|review store/i);
          expect(await readFile(sentinel, "utf8")).toBe("operator-owned\n");
        } finally {
          await rm(external, { recursive: true, force: true });
        }
      });
    }
  });

  test("rejects in-place bundle member mutation observed through retained handles", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      await updateReviewState(planDir, { answers: { race: "A" } });
      const bundle = await currentBundlePath(planDir);
      const state = join(bundle, "plan-state.json");
      const originalOpen = fs.open;
      const originalWriteFile = fs.writeFile;
      let mutated = false;
      spyOn(fs, "open").mockImplementation(async (path, flags, mode) => {
        const handle = await originalOpen(path, flags, mode);
        if (!mutated && String(path).endsWith("/comments.json")) {
          const originalHandleReadFile = handle.readFile.bind(handle);
          spyOn(handle, "readFile").mockImplementation((async (options?: unknown) => {
            const result = await originalHandleReadFile(options as never);
            mutated = true;
            const source = await readFile(state, "utf8");
            await originalWriteFile(state, source.replace('"A"', '"B"'));
            await fs.utimes(state, new Date(0), new Date(0));
            return result;
          }) as typeof handle.readFile);
        }
        return handle;
      });

      const error = await readReviewState(planDir).then(() => undefined, (reason) => reason);
      expect(mutated).toBe(true);
      expect(String(error)).toMatch(/member 'plan-state\.json' changed/i);
    });
  });

  test("fails closed when initialized pointers, core files, or compatibility paths are replaced", async () => {
    for (const missingFile of ["plan-state.json", "comments.json"] as const) {
      await withFixture("minimal-plan", async (planDir) => {
        await approvePlan(planDir, "tester");
        await rm(join(await currentBundlePath(planDir), missingFile));
        await expect(readReviewState(planDir)).rejects.toThrow(new RegExp(`missing ${missingFile}`, "i"));
      });
    }

    await withFixture("minimal-plan", async (planDir) => {
      await approvePlan(planDir, "tester");
      const current = join(planDir, ".muse-review", "current");
      await rm(current);
      await expect(readReviewState(planDir)).rejects.toThrow();
      expect((await readdir(join(planDir, ".muse-review", "bundles"))).length).toBeGreaterThan(0);
    });

    await withFixture("minimal-plan", async (planDir) => {
      await approvePlan(planDir, "tester");
      const current = join(planDir, ".muse-review", "current");
      await rm(current);
      await fs.symlink(join("bundles", "missing-generation"), current);
      await expect(readReviewState(planDir)).rejects.toThrow();
    });

    await withFixture("minimal-plan", async (planDir) => {
      await approvePlan(planDir, "tester");
      const compatibilityState = join(planDir, "plan-state.json");
      await rm(compatibilityState);
      await writeFile(compatibilityState, "operator-owned regular file\n");
      await expect(updateReviewState(planDir, { answers: { unsafe: "change" } })).rejects.toThrow(/compatibility paths/i);
      expect(await readFile(compatibilityState, "utf8")).toBe("operator-owned regular file\n");
    });
  });

  test("enforces unique collision-safe comment identities and unambiguous resolution", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const first = await addComment(planDir, { blockId: "summary", body: "First" });
      const second = await addComment(planDir, { blockId: "summary", body: "Second" });
      expect(first.id).not.toBe(second.id);
      expect(first.id).toMatch(/^c-[0-9a-f-]+$/);
      await expect(addComment(planDir, { id: first.id, blockId: "summary", body: "Duplicate" })).rejects.toMatchObject({ failure: "conflict" });
      await expect(resolveComment(planDir, "missing-comment")).rejects.toThrow(/Unknown or ambiguous comment id/);
    });

    await withFixture("minimal-plan", async (planDir) => {
      const duplicate = {
        id: "same-id",
        blockId: "summary",
        body: "Duplicate",
        status: "open",
        createdAt: "2026-07-01T12:00:00.000Z",
      };
      await writeFile(join(planDir, "comments.json"), JSON.stringify([duplicate, duplicate]));
      await expect(readComments(planDir)).rejects.toThrow(/unique nonblank ids/i);
    });
  });

  test("strictly validates manifest paths, scalar types, enums, arrays, and unknown fields", async () => {
    const invalidManifests: Record<string, unknown>[] = [
      { kind: "unknown" },
      { source: ["valid", 42] },
      { slug: "two\nlines" },
      { title: "two\nlines" },
      { entry: "../outside.mdx" },
      { entry: "/absolute/plan.mdx" },
      { unexpected: true },
    ];
    for (const patch of invalidManifests) {
      await withFixture("minimal-plan", async (planDir) => {
        const path = join(planDir, "visual-explainer.json");
        const manifest = JSON.parse(await readFile(path, "utf8")) as Record<string, unknown>;
        await writeFile(path, JSON.stringify({ ...manifest, ...patch }));
        await expect(loadPlanFolder(planDir)).rejects.toThrow(/manifest|kind|source|slug|title|entry|unknown/i);
      });
    }
  });

  test("rejects unknown comment fields and incoherent resolution timestamps", async () => {
    const base = {
      id: "c-invalid",
      blockId: "summary",
      body: "Invalid persisted comment",
      status: "open",
      createdAt: "2026-07-01T12:00:00.000Z",
    };
    const invalidComments = [
      { ...base, unexpected: true },
      { ...base, resolvedAt: "2026-07-01T12:01:00.000Z" },
      { ...base, status: "resolved" },
      { ...base, status: "resolved", resolvedAt: "not-a-date" },
      { ...base, createdAt: "not-a-date" },
    ];
    for (const comment of invalidComments) {
      await withFixture("minimal-plan", async (planDir) => {
        await writeFile(join(planDir, "comments.json"), JSON.stringify([comment]));
        await expect(readComments(planDir)).rejects.toThrow(/comment|timestamp|resolved|unknown/i);
      });
    }
  });

  test("rejects orphaned legacy comments before cold initialization", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const statePath = join(planDir, "plan-state.json");
      const commentsPath = join(planDir, "comments.json");
      const stateBytes = `${JSON.stringify({
        status: "in_review",
        answers: {},
        checklist: {},
        unresolvedCommentIds: ["c-orphan"],
      }, null, 2)}\n`;
      const commentBytes = `${JSON.stringify([{
        id: "c-orphan",
        blockId: "removed-block",
        body: "Orphan blocker",
        status: "open",
        createdAt: "2026-07-01T12:00:00.000Z",
      }], null, 2)}\n`;
      await writeFile(statePath, stateBytes);
      await writeFile(commentsPath, commentBytes);

      await expect(readReviewState(planDir)).rejects.toThrow(/persisted comment.*unknown blockId/i);

      expect(await Bun.file(join(planDir, ".muse-review")).exists()).toBe(false);
      expect(await readFile(statePath, "utf8")).toBe(stateBytes);
      expect(await readFile(commentsPath, "utf8")).toBe(commentBytes);
    });
  });

  test("rejects orphaned comments in the current generation without publication", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      await readReviewState(planDir);
      const pointer = join(planDir, ".muse-review", "current");
      const target = await readlink(pointer);
      const commentsPath = join(planDir, ".muse-review", target, "comments.json");
      const commentBytes = `${JSON.stringify([{
        id: "c-current-orphan",
        blockId: "removed-block",
        body: "Current orphan blocker",
        status: "open",
        createdAt: "2026-07-01T12:00:00.000Z",
      }], null, 2)}\n`;
      await writeFile(commentsPath, commentBytes);

      await expect(readComments(planDir)).rejects.toThrow(/persisted comment.*unknown blockId/i);

      expect(await readlink(pointer)).toBe(target);
      expect(await readFile(commentsPath, "utf8")).toBe(commentBytes);
    });
  });

  test("returns 422 for a cold unknown comment block without creating review state", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      try {
        const response = await post(server, "/api/comments", {
          id: "c-cold-unknown",
          blockId: "removed-block",
          body: "Must fail before initialization",
        });
        expect(response.status).toBe(422);
        expect(await response.text()).toMatch(/unknown comment blockId/i);
        expect(await Bun.file(join(planDir, ".muse-review")).exists()).toBe(false);
      } finally {
        server.stop(true);
      }
    });
  });

  test("validates canonical handoff plan identity and nested runtime fields", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const handoff = await approvePlan(planDir, "tester");
      const state = await readReviewState(planDir);
      const malformed = { ...handoff, approvedScope: [42] } as unknown as AgentHandoff;
      const bundle = await currentBundlePath(planDir);
      await writeFile(join(bundle, "agent-handoff.json"), `${JSON.stringify(malformed, null, 2)}\n`);
      await writeFile(join(bundle, "agent-handoff.md"), formatAgentHandoffMarkdown(malformed));
      expect((await readReviewState(planDir)).status).toBe("needs_revision");
      await expect(readPublishedArtifact(planDir, "agent-handoff.json")).rejects.toThrow();
      expect(state.status).toBe("approved");
    });

    let sourceState: ReviewState | undefined;
    let wrongIdentity: AgentHandoff | undefined;
    await withFixture("minimal-plan", async (sourceDir) => {
      const handoff = await approvePlan(sourceDir, "tester");
      sourceState = await readReviewState(sourceDir);
      wrongIdentity = { ...handoff, planSlug: "wrong-plan" };
    });
    await withFixture("minimal-plan", async (planDir) => {
      await writeFile(join(planDir, "plan-state.json"), JSON.stringify(sourceState));
      await writeFile(join(planDir, "agent-handoff.json"), JSON.stringify(wrongIdentity));
      await writeFile(join(planDir, "agent-handoff.md"), formatAgentHandoffMarkdown(wrongIdentity!));
      expect((await readReviewState(planDir)).status).toBe("needs_revision");
    });
  });

  test("round-trips every handoff field through injective structural-safe Markdown", () => {
    const handoff: AgentHandoff = {
      status: "approved",
      planSlug: "safe\n## Forged",
      planPath: "/tmp/plan\rStatus: rejected",
      approvedAt: "2026-07-01T12:00:00.000Z",
      approvedScope: ["Scope\u0000entry"],
      decisions: ["<script>unsafe</script>"],
      answers: { "\\u000a": ["line\nbreak"] },
      implementationEntry: "/tmp/implementation\n## Forged",
      approvalDigest: "a".repeat(64),
      verification: [],
      openRisks: [],
      overallComment: "Ship it\n## Forged",
      feedback: [
        {
          id: "f-forged",
          body: "Tighten this copy",
          anchor: { blockId: "summary", quote: "<script>unsafe</script>", startOffset: 0 },
          quote: "<script>unsafe</script>",
        },
      ],
    };

    const markdown = formatAgentHandoffMarkdown(handoff);

    expect(parseAgentHandoffMarkdown(markdown)).toEqual(handoff);
    expect(markdown).toContain(`Implementation-Entry: ${encodeMarkdownText(handoff.implementationEntry)}`);
    expect(markdown).toContain(`Approval-Digest: ${handoff.approvalDigest}`);
    expect(markdown).not.toContain("\n## Forged");
    expect(markdown).not.toContain("<script>");
    expect(encodeMarkdownText("\n")).not.toBe(encodeMarkdownText("\\u000a"));
    expect(decodeMarkdownText(encodeMarkdownText("\\u000a\n"))).toBe("\\u000a\n");
  });

  test("Covers CR-3. seals outstanding feedback and an overall comment into the handoff, marks feedback delivered, and round-trips both", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const alreadyDelivered = await addFeedback(planDir, { anchor: { blockId: "summary", quote: "local-first", startOffset: 0 }, body: "Handled in a prior round." });
      const bundle = await currentBundlePath(planDir);
      const feedbackPath = join(bundle, "feedback.json");
      const priorFeedback = JSON.parse(await readFile(feedbackPath, "utf8")) as FeedbackItem[];
      await writeFile(
        feedbackPath,
        JSON.stringify(priorFeedback.map((item) => (item.id === alreadyDelivered.id ? { ...item, status: "delivered" } : item))),
      );

      const outstandingA = await addFeedback(planDir, { anchor: { blockId: "summary", quote: "MDX", startOffset: 20 }, body: "Tighten this wording." });
      const outstandingB = await addFeedback(planDir, { body: "No anchor on this one." });

      const handoff = await approvePlan(planDir, "tester", "  Ship it, nice work!  ");

      expect(handoff.overallComment).toBe("Ship it, nice work!");
      expect(handoff.feedback).toHaveLength(2);
      // The sealed anchor is re-resolved against the block's current text (still "MDX" at the
      // same spot), so it carries a corrected startOffset and an "exact" drift status rather than
      // a verbatim copy of the anchor as originally captured.
      expect(handoff.feedback).toEqual(expect.arrayContaining([
        { id: outstandingA.id, body: outstandingA.body, anchor: { ...outstandingA.anchor, startOffset: 14, status: "exact" }, quote: outstandingA.anchor?.quote },
        { id: outstandingB.id, body: outstandingB.body },
      ]));

      const feedbackAfter = await readFeedback(planDir);
      expect(feedbackAfter.find((item) => item.id === alreadyDelivered.id)?.status).toBe("delivered");
      expect(feedbackAfter.find((item) => item.id === outstandingA.id)?.status).toBe("delivered");
      expect(feedbackAfter.find((item) => item.id === outstandingB.id)?.status).toBe("delivered");

      expect(JSON.parse(await readPublishedArtifact(planDir, "agent-handoff.json"))).toEqual(handoff);
      const markdown = await readPublishedArtifact(planDir, "agent-handoff.md");
      expect(markdown).toContain(encodeMarkdownText("Ship it, nice work!"));
      expect(markdown).toContain("Tighten this wording.");
      expect(parseAgentHandoffMarkdown(markdown)).toEqual(handoff);
    });
  });

  test("resolves anchor drift into sealedFeedback when the block text changed before approval, without dropping either item", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      // Recorded at "Muse interactive pipeline"'s real position (35) in the original summary
      // body, so the edit below - which shifts it well past the block - reads as "moved" rather
      // than "exact".
      const moved = await addFeedback(planDir, {
        anchor: { blockId: "summary", quote: "Muse interactive pipeline", startOffset: 35 },
        body: "Tighten this claim.",
      });
      const orphaned = await addFeedback(planDir, {
        anchor: { blockId: "summary", quote: "local-first", startOffset: 2 },
        body: "This point may no longer apply.",
      });

      const path = join(planDir, "plan.mdx");
      const source = await readFile(path, "utf8");
      // Rewrite the summary block's body: "local-first" is gone entirely (orphaning that anchor)
      // and "Muse interactive pipeline" resurfaces far from its recorded offset (moving the other).
      await writeFile(
        path,
        source.replace(
          "A local-first MDX plan proving the Muse interactive pipeline.",
          "A thoroughly-reworked MDX plan with new framing up front, before finally proving the Muse interactive pipeline.",
        ),
      );

      const handoff = await approvePlan(planDir, "tester");

      expect(handoff.feedback).toHaveLength(2);
      const movedEntry = handoff.feedback.find((item) => item.id === moved.id);
      const orphanedEntry = handoff.feedback.find((item) => item.id === orphaned.id);
      expect(movedEntry?.anchor?.status).toBe("moved");
      expect(orphanedEntry?.anchor?.status).toBe("orphaned");
      // Neither anchored item was dropped from the handoff despite the drift.
      expect(movedEntry?.body).toBe("Tighten this claim.");
      expect(orphanedEntry?.body).toBe("This point may no longer apply.");
    });
  });

  test("omits overallComment and leaves feedback empty when approving without either", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const handoff = await approvePlan(planDir, "tester");
      expect(handoff.overallComment).toBeUndefined();
      expect(handoff.feedback).toEqual([]);
      expect(Object.keys(handoff)).not.toContain("overallComment");
      expect(JSON.parse(await readPublishedArtifact(planDir, "agent-handoff.json"))).toEqual(handoff);
    });
  });

  test("keeps the approval digest unchanged when only the overall comment or sealed feedback batch differs", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const handoff = await approvePlan(planDir, "tester", "Original comment");
      const state = await readReviewState(planDir);
      expect(state.overallComment).toBe("Original comment");

      const plan = await loadPlanFolder(planDir);
      const mutatedState: ReviewState = {
        ...state,
        overallComment: "A totally different comment",
        sealedFeedback: [{ id: "f-injected", body: "Different feedback entirely" }],
      };
      const mutatedHandoff = generateAgentHandoff(plan, mutatedState);
      const mutatedMarkdown = formatAgentHandoffMarkdown(mutatedHandoff);

      const bundle = await currentBundlePath(planDir);
      await writeFile(join(bundle, "plan-state.json"), `${JSON.stringify(mutatedState, null, 2)}\n`);
      await writeFile(join(bundle, "agent-handoff.json"), `${JSON.stringify(mutatedHandoff, null, 2)}\n`);
      await writeFile(join(bundle, "agent-handoff.md"), mutatedMarkdown);

      const reread = await readReviewState(planDir);
      expect(reread.status).toBe("approved");
      expect(reread.approvalDigest).toBe(handoff.approvalDigest);
    });
  });

  test("still blocks approval on unresolved required items even with an overall comment supplied", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      await setReadinessPolicy(planDir);
      await expect(approvePlan(planDir, "tester", "Please approve anyway")).rejects.toThrow(/runtime|schema/i);
      expect((await readReviewState(planDir)).status).toBe("draft");
    });
  });

  test("rejects a non-string overallComment and unknown fields on /api/approve, and accepts overallComment alone", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      try {
        for (const body of [{ overallComment: 42 }, { reviewer: "tester", overallComment: 42 }, { overallComment: "fine", extra: true }]) {
          const response = await post(server, "/api/approve", body);
          expect(response.status).toBe(400);
          expect(await response.text()).toMatch(/exactly|nonblank/i);
        }
        const response = await post(server, "/api/approve", { overallComment: "Looks good" });
        expect(response.ok).toBe(true);
        const handoff = await response.json();
        expect(handoff.overallComment).toBe("Looks good");
        expect((await readReviewState(planDir)).reviewer).toBe("local-reviewer");
      } finally {
        server.stop(true);
      }
    });
  });

  test("revalidates approved state against current plan and canonical handoff content", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const original = await approvePlan(planDir, "tester");
      const path = join(planDir, "plan.mdx");
      const source = await readFile(path, "utf8");
      await writeFile(path, source.replace("Use local MDX", "Use a changed rendering policy"));

      expect((await readReviewState(planDir)).status).toBe("needs_revision");
      await expect(readPublishedArtifact(planDir, "agent-handoff.json")).rejects.toThrow();
      await expect(readPublishedArtifact(planDir, "agent-handoff.md")).rejects.toThrow();
      expect(original.status).toBe("approved");
    });

    await withFixture("minimal-plan", async (planDir) => {
      await approvePlan(planDir, "tester");
      await setReadinessPolicy(planDir);

      expect((await readReviewState(planDir)).status).toBe("needs_revision");
      await expect(readPublishedArtifact(planDir, "agent-handoff.json")).rejects.toThrow();
    });
  });

  test("rejects unknown, malformed, and incoherent persisted approval metadata", async () => {
    const invalidStates = [
      {
        status: "approved",
        approvedAt: "not-an-iso-date",
        reviewer: "tester",
        answers: {},
        checklist: {},
        unresolvedCommentIds: [],
      },
      {
        status: "approved",
        approvedAt: "2026-07-01T12:00:00.000Z",
        reviewer: " ",
        answers: {},
        checklist: {},
        unresolvedCommentIds: [],
      },
      {
        status: "in_review",
        approvedAt: "2026-07-01T12:00:00.000Z",
        reviewer: "stale-reviewer",
        answers: {},
        checklist: {},
        unresolvedCommentIds: [],
      },
      {
        status: "draft",
        answers: {},
        checklist: {},
        unresolvedCommentIds: [],
        unexpected: true,
      },
    ];

    for (const state of invalidStates) {
      await withFixture("minimal-plan", async (planDir) => {
        await writeFile(join(planDir, "plan-state.json"), JSON.stringify(state));
        await expect(readReviewState(planDir)).rejects.toThrow(/unknown|approvedAt|reviewer|metadata|approved/i);
      });
    }
  });

  test("locks the canonical plan directory despite legacy lock-file replacement", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const legacyLockPath = join(planDir, ".muse-review.lock");
      await writeFile(legacyLockPath, "legacy lock\n");
      const first = await acquirePlanLock(planDir);
      await rm(legacyLockPath);
      await writeFile(legacyLockPath, "replacement lock\n");
      await expect(first.assertOwned()).rejects.toThrow(/lock path generation changed/i);
      const contender = Bun.spawn([
        process.execPath,
        join(repoRoot, "tests", "helpers", "review-lock-owner.ts"),
        planDir,
        "--signal-attempt",
      ], { cwd: repoRoot, stdout: "pipe" });
      const output = contender.stdout.getReader();
      const attempted = await output.read();
      expect(new TextDecoder().decode(attempted.value)).toContain("attempting");

      await first.release();
      const acquired = await output.read();
      expect(new TextDecoder().decode(acquired.value)).toContain("ready");
      contender.kill();
      await contender.exited;
      expect(await readFile(legacyLockPath, "utf8")).toBe("replacement lock\n");
    });
  });
  test("keeps one legacy descriptor while waiting and fails closed after pathname replacement", async () => {
    if (process.platform === "win32") return;
    await withFixture("minimal-plan", async (planDir) => {
      const legacyLockPath = join(planDir, ".muse-review.lock");
      const dataPath = join(planDir, "legacy-generation-writes.json");
      await writeFile(legacyLockPath, "parent generation\n");
      await writeFile(dataPath, "[]\n");
      const parent = Bun.spawn([
        process.execPath,
        join(repoRoot, "tests", "helpers", "parent-review-process.ts"),
        planDir,
        "--controlled-write",
        dataPath,
        "parent",
      ], { cwd: repoRoot, stdin: "pipe", stdout: "pipe", stderr: "pipe" });
      const [parentSignal, parentCapture] = parent.stdout.tee();
      expect(new TextDecoder().decode((await parentSignal.getReader().read()).value)).toContain("acquired");

      const current = Bun.spawn([
        process.execPath,
        join(repoRoot, "tests", "helpers", "review-lock-owner.ts"),
        planDir,
        "--signal-write",
        dataPath,
        "current",
      ], { cwd: repoRoot, stdout: "pipe", stderr: "pipe" });
      const [currentSignal, currentCapture] = current.stdout.tee();
      expect(new TextDecoder().decode((await currentSignal.getReader().read()).value)).toContain("attempting");

      // A real delay is required to let the child bind the parent-held OS descriptor before pathname replacement.
      await Bun.sleep(25);
      await rm(legacyLockPath);
      await writeFile(legacyLockPath, "replacement generation\n");
      parent.stdin.write("release\n");
      await parent.stdin.end();

      expect(await parent.exited).toBe(0);
      expect(await current.exited).not.toBe(0);
      expect(await new Response(parentCapture).text()).toContain("acknowledged");
      const currentOutput = await new Response(currentCapture).text();
      expect(currentOutput).not.toContain("ready");
      expect(currentOutput).not.toContain("acknowledged");
      expect(JSON.parse(await readFile(dataPath, "utf8"))).toEqual(["parent"]);
      expect(await readFile(legacyLockPath, "utf8")).toBe("replacement generation\n");
    });
  });

  test("bounds the parent-after-rebind threat while the current directory lock remains held", async () => {
    if (process.platform === "win32") return;
    await withFixture("minimal-plan", async (planDir) => {
      const legacyLockPath = join(planDir, ".muse-review.lock");
      const dataPath = join(planDir, "parent-after-rebind-writes.json");
      await writeFile(legacyLockPath, "current generation\n");
      await writeFile(dataPath, "[]\n");
      const current = await acquirePlanLock(planDir);
      await rm(legacyLockPath);
      await writeFile(legacyLockPath, "parent replacement\n");

      const parent = Bun.spawn([
        process.execPath,
        join(repoRoot, "tests", "helpers", "parent-review-process.ts"),
        planDir,
        "--write",
        dataPath,
        "parent",
      ], { cwd: repoRoot, stdout: "pipe", stderr: "pipe" });
      expect(await parent.exited).toBe(0);
      expect(await new Response(parent.stdout).text()).toContain("acknowledged");
      await expect(current.assertOwned()).rejects.toThrow(/lock path generation changed/i);
      await current.release();
      expect(JSON.parse(await readFile(dataPath, "utf8"))).toEqual(["parent"]);
    });
  });

  test("binds each aliased state transaction to one canonical plan root", async () => {
    await withFixture("minimal-plan", async (originalDir) => {
      await withFixture("minimal-plan", async (replacementDir) => {
        const aliasRoot = await mkdtemp(join(tmpdir(), "ve-ip-plan-alias-"));
        const alias = join(aliasRoot, "plan");
        try {
          await readReviewState(originalDir);
          await readReviewState(replacementDir);
          await fs.symlink(originalDir, alias);
          const originalOpen = fs.open;
          const entered = Promise.withResolvers<void>();
          const resume = Promise.withResolvers<void>();
          let paused = false;
          spyOn(fs, "open").mockImplementation((async (path, flags, mode) => {
            const handle = await originalOpen(path, flags, mode);
            if (!paused && String(path) === join(originalDir, ".muse-review.lock")) {
              paused = true;
              entered.resolve();
              await resume.promise;
            }
            return handle;
          }) as typeof fs.open);

          const holder = updateReviewState(alias, { answers: { holder: "original" } });
          await entered.promise;
          await rm(alias);
          await fs.symlink(replacementDir, alias);
          await updateReviewState(alias, { answers: { contender: "replacement" } });
          resume.resolve();
          await holder;
          mock.restore();

          expect((await readReviewState(originalDir)).answers).toEqual({ holder: "original" });
          expect((await readReviewState(replacementDir)).answers).toEqual({ contender: "replacement" });
        } finally {
          mock.restore();
          await rm(aliasRoot, { recursive: true, force: true });
        }
      });
    });
  });


  test("serializes both directions across the exact parent lock protocol", async () => {
    if (process.platform === "win32") return;
    await withFixture("minimal-plan", async (planDir) => {
      const parentHelper = join(repoRoot, "tests", "helpers", "parent-review-process.ts");
      const currentHelper = join(repoRoot, "tests", "helpers", "review-lock-owner.ts");

      const parentHolder = Bun.spawn([process.execPath, parentHelper, planDir, "--hold"], {
        cwd: repoRoot,
        stdout: "pipe",
      });
      expect(new TextDecoder().decode((await parentHolder.stdout.getReader().read()).value)).toContain("acquired");
      const currentContender = Bun.spawn([process.execPath, currentHelper, planDir, "--signal-attempt"], {
        cwd: repoRoot,
        stdout: "pipe",
      });
      const currentOutput = currentContender.stdout.getReader();
      const currentAttempt = new TextDecoder().decode((await currentOutput.read()).value);
      expect(currentAttempt).toContain("attempting");
      expect(currentAttempt).not.toContain("ready");
      let currentAcquired = false;
      const currentReady = currentOutput.read().then((result) => {
        currentAcquired = true;
        return result;
      });
      // A real delay is required here to prove the OS-level cross-process lock remains blocked.
      await Bun.sleep(25);
      expect(currentAcquired).toBe(false);
      parentHolder.kill();
      await parentHolder.exited;
      expect(new TextDecoder().decode((await currentReady).value)).toContain("ready");
      currentContender.kill();
      await currentContender.exited;

      const currentHolder = Bun.spawn([process.execPath, currentHelper, planDir], {
        cwd: repoRoot,
        stdout: "pipe",
      });
      expect(new TextDecoder().decode((await currentHolder.stdout.getReader().read()).value)).toContain("ready");
      const parentContender = Bun.spawn([process.execPath, parentHelper, planDir, "--signal-attempt"], {
        cwd: repoRoot,
        stdout: "pipe",
      });
      const parentOutput = parentContender.stdout.getReader();
      const parentAttempt = new TextDecoder().decode((await parentOutput.read()).value);
      expect(parentAttempt).toContain("attempting");
      expect(parentAttempt).not.toContain("acquired");
      let parentAcquired = false;
      const parentReady = parentOutput.read().then((result) => {
        parentAcquired = true;
        return result;
      });
      // A real delay is required here to prove the reverse OS-level lock dependency.
      await Bun.sleep(25);
      expect(parentAcquired).toBe(false);
      currentHolder.kill();
      await currentHolder.exited;
      expect(new TextDecoder().decode((await parentReady).value)).toContain("acquired");
      parentContender.kill();
      await parentContender.exited;
    });
  });

  test("preserves every acknowledged mixed-version write without deadlock", async () => {
    if (process.platform === "win32") return;
    await withFixture("minimal-plan", async (planDir) => {
      const dataPath = join(planDir, "mixed-lock-writes.json");
      await writeFile(dataPath, "[]\n");
      const parentHelper = join(repoRoot, "tests", "helpers", "parent-review-process.ts");
      const currentHelper = join(repoRoot, "tests", "helpers", "review-lock-owner.ts");
      const expected = Array.from({ length: 24 }, (_, index) => `write-${index}`);
      const writers = expected.map((key, index) => Bun.spawn([
        process.execPath,
        index % 2 === 0 ? parentHelper : currentHelper,
        planDir,
        "--write",
        dataPath,
        key,
      ], {
        cwd: repoRoot,
        stdout: "pipe",
        stderr: "pipe",
      }));

      const results = await Promise.all(writers.map(async (writer) => ({
        exitCode: await writer.exited,
        output: await new Response(writer.stdout).text(),
      })));
      expect(results.map((result) => result.exitCode)).toEqual(expected.map(() => 0));
      expect(results.every((result) => result.output.includes("acknowledged"))).toBe(true);
      const persisted = JSON.parse(await readFile(dataPath, "utf8")) as string[];
      expect(persisted.sort()).toEqual(expected.sort());
    });
  });

  test("rejects a legacy lock symlink without touching its target", async () => {
    if (process.platform === "win32") return;
    await withFixture("minimal-plan", async (planDir) => {
      const externalDir = await mkdtemp(join(tmpdir(), "ve-ip-parent-lock-"));
      const external = join(externalDir, "sentinel");
      const legacyLockPath = join(planDir, ".muse-review.lock");
      try {
        await writeFile(external, "operator-owned\n");
        await fs.symlink(external, legacyLockPath);

        await expect(acquirePlanLock(planDir)).rejects.toThrow();
        expect(await readFile(external, "utf8")).toBe("operator-owned\n");
        expect(await readlink(legacyLockPath)).toBe(external);
      } finally {
        await rm(externalDir, { recursive: true, force: true });
      }
    });
  });

  test("fences a lock holder when the canonical plan-root generation is rebound", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const displacedRoot = `${planDir}.displaced`;
      const displaced = await acquirePlanLock(planDir);
      await rename(planDir, displacedRoot);
      await mkdir(planDir);
      try {
        await expect(displaced.assertOwned()).rejects.toThrow(/plan root generation changed/i);
        const successor = await acquirePlanLock(planDir);
        await successor.release();
      } finally {
        await displaced.release();
        await rm(planDir, { recursive: true, force: true });
        await rename(displacedRoot, planDir);
      }
    });
  });

  test("recovers both current and parent lock domains when owners exit", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const owner = Bun.spawn([process.execPath, join(repoRoot, "tests", "helpers", "review-lock-owner.ts"), planDir], {
        cwd: repoRoot,
        stdout: "pipe",
      });
      const ready = await owner.stdout.getReader().read();
      expect(new TextDecoder().decode(ready.value)).toContain("ready");
      owner.kill();
      await owner.exited;

      const successor = await acquirePlanLock(planDir);
      await successor.release();

      const parentOwner = Bun.spawn([
        process.execPath,
        join(repoRoot, "tests", "helpers", "parent-review-process.ts"),
        planDir,
        "--hold",
      ], {
        cwd: repoRoot,
        stdout: "pipe",
      });
      const parentReady = await parentOwner.stdout.getReader().read();
      expect(new TextDecoder().decode(parentReady.value)).toContain("acquired");
      parentOwner.kill();
      await parentOwner.exited;

      const postParentSuccessor = await acquirePlanLock(planDir);
      await postParentSuccessor.release();
    });
  });

  test("keeps Windows lock acquisition bounded across both blocking directions and owner exit", async () => {
    if (process.platform !== "win32") return;
    await withFixture("minimal-plan", async (planDir) => {
      const helper = join(repoRoot, "tests", "helpers", "review-lock-owner.ts");
      // Windows process locks run on the OS clock; this deadline bounds a hung native acquisition.
      const withinBound = async <T>(promise: Promise<T>, label: string): Promise<T> => Promise.race([
        promise,
        Bun.sleep(5_000).then(() => { throw new Error(`Timed out waiting for ${label}`); }),
      ]);

      const mainHolder = await acquirePlanLock(planDir);
      const childContender = Bun.spawn([process.execPath, helper, planDir, "--signal-attempt"], {
        cwd: repoRoot,
        stdout: "pipe",
        stderr: "pipe",
      });
      const childOutput = childContender.stdout.getReader();
      expect(new TextDecoder().decode((await withinBound(childOutput.read(), "child attempt")).value)).toContain("attempting");
      let childReady = false;
      const childReadyResult = childOutput.read().then((result) => {
        childReady = true;
        return result;
      });
      // The child exposes no intermediate lock event, so a real interval proves native contention remains blocked.
      await Bun.sleep(40);
      expect(childReady).toBe(false);
      await mainHolder.release();
      expect(new TextDecoder().decode((await withinBound(childReadyResult, "child acquisition")).value)).toContain("ready");
      childContender.kill();
      await withinBound(childContender.exited, "child holder exit");

      const childHolder = Bun.spawn([process.execPath, helper, planDir], {
        cwd: repoRoot,
        stdout: "pipe",
        stderr: "pipe",
      });
      expect(new TextDecoder().decode((await withinBound(childHolder.stdout.getReader().read(), "child holder")).value)).toContain("ready");
      let mainReady = false;
      const mainContender = acquirePlanLock(planDir).then((lock) => {
        mainReady = true;
        return lock;
      });
      // The in-process contender likewise has no observable event before native acquisition completes.
      await Bun.sleep(40);
      expect(mainReady).toBe(false);
      childHolder.kill();
      await withinBound(childHolder.exited, "owner exit");
      const acquiredAfterExit = await withinBound(mainContender, "main acquisition after owner exit");
      await acquiredAfterExit.release();

      const dataPath = join(planDir, "windows-mixed-lock-writes.json");
      await writeFile(dataPath, "[]\n");
      const expected = Array.from({ length: 16 }, (_, index) => `windows-write-${index}`);
      const writers = expected.map((key) => Bun.spawn([
        process.execPath,
        helper,
        planDir,
        "--write",
        dataPath,
        key,
      ], { cwd: repoRoot, stdout: "pipe", stderr: "pipe" }));
      const results = await withinBound(Promise.all(writers.map(async (writer) => ({
        exitCode: await writer.exited,
        output: await new Response(writer.stdout).text(),
      }))), "mixed Windows writes");
      expect(results.map((result) => result.exitCode)).toEqual(expected.map(() => 0));
      expect(results.every((result) => result.output.includes("acknowledged"))).toBe(true);
      expect((JSON.parse(await readFile(dataPath, "utf8")) as string[]).sort()).toEqual(expected.sort());
    });
  });

  test("rejects Windows pathname generation changes and binds alias contenders canonically", async () => {
    if (process.platform !== "win32") return;
    const helper = join(repoRoot, "tests", "helpers", "review-lock-owner.ts");
    // Windows process locks run on the OS clock; this deadline bounds a hung native acquisition.
    const withinBound = async <T>(promise: Promise<T>, label: string): Promise<T> => Promise.race([
      promise,
      Bun.sleep(5_000).then(() => { throw new Error(`Timed out waiting for ${label}`); }),
    ]);

    await withFixture("minimal-plan", async (planDir) => {
      const owner = Bun.spawn([process.execPath, helper, planDir], { cwd: repoRoot, stdout: "pipe", stderr: "pipe" });
      expect(new TextDecoder().decode((await withinBound(owner.stdout.getReader().read(), "Windows owner")).value)).toContain("ready");
      const contender = Bun.spawn([process.execPath, helper, planDir, "--signal-attempt"], {
        cwd: repoRoot,
        stdout: "pipe",
        stderr: "pipe",
      });
      const [contenderSignal, contenderCapture] = contender.stdout.tee();
      expect(new TextDecoder().decode((await withinBound(contenderSignal.getReader().read(), "Windows contender")).value)).toContain("attempting");
      // Allow the child to enter LockFileEx contention before mutating the retained pathname generation.
      await Bun.sleep(40);
      await writeFile(join(planDir, ".muse-review.lock"), "changed while contended\n");
      owner.kill();
      await withinBound(owner.exited, "Windows owner exit");
      expect(await withinBound(contender.exited, "generation-change rejection")).not.toBe(0);
      expect(await new Response(contenderCapture).text()).not.toContain("ready");
    });

    await withFixture("minimal-plan", async (originalDir) => {
      await withFixture("minimal-plan", async (replacementDir) => {
        const aliasRoot = await mkdtemp(join(tmpdir(), "ve-ip-windows-alias-"));
        const alias = join(aliasRoot, "plan");
        const originalData = join(originalDir, "alias-writes.json");
        const replacementData = join(replacementDir, "alias-writes.json");
        await Promise.all([writeFile(originalData, "[]\n"), writeFile(replacementData, "[]\n")]);
        await fs.symlink(originalDir, alias, "junction");
        try {
          const holder = Bun.spawn([process.execPath, helper, originalDir], { cwd: repoRoot, stdout: "pipe", stderr: "pipe" });
          expect(new TextDecoder().decode((await withinBound(holder.stdout.getReader().read(), "aliased owner")).value)).toContain("ready");
          const contender = Bun.spawn([
            process.execPath,
            helper,
            alias,
            "--signal-write",
            originalData,
            "original",
          ], { cwd: repoRoot, stdout: "pipe", stderr: "pipe" });
          const [contenderSignal, contenderCapture] = contender.stdout.tee();
          expect(new TextDecoder().decode((await withinBound(contenderSignal.getReader().read(), "aliased contender")).value)).toContain("attempting");
          // Allow the aliased child to bind its canonical root before the junction is retargeted.
          await Bun.sleep(40);
          await rm(alias);
          await fs.symlink(replacementDir, alias, "junction");
          holder.kill();
          await withinBound(holder.exited, "aliased owner exit");
          expect(await withinBound(contender.exited, "aliased contender completion")).toBe(0);
          expect(await new Response(contenderCapture).text()).toContain("acknowledged");

          const replacementWriter = Bun.spawn([
            process.execPath,
            helper,
            alias,
            "--write",
            replacementData,
            "replacement",
          ], { cwd: repoRoot, stdout: "pipe", stderr: "pipe" });
          expect(await withinBound(replacementWriter.exited, "retargeted alias write")).toBe(0);
          expect(JSON.parse(await readFile(originalData, "utf8"))).toEqual(["original"]);
          expect(JSON.parse(await readFile(replacementData, "utf8"))).toEqual(["replacement"]);
        } finally {
          await rm(aliasRoot, { recursive: true, force: true });
        }
      });
    });
  });

  test("classifies injected Unix flock results without timers", () => {
    for (const [platform, errno] of [["darwin", 35], ["linux", 11]] as const) {
      let errnoReads = 0;
      const retry = tryUnixFlockForTesting(
        () => -1,
        () => {
          errnoReads += 1;
          return errno;
        },
        42,
        `/tmp/${platform}-retry.lock`,
        platform,
      );
      expect(retry).toBeUndefined();
      expect(errnoReads).toBe(1);
    }

    const terminalCases = [
      ["darwin", 9, "EBADF"],
      ["darwin", 77, "ENOLCK"],
      ["darwin", 5, "EIO"],
      ["darwin", 102, "EOPNOTSUPP"],
      ["linux", 9, "EBADF"],
      ["linux", 37, "ENOLCK"],
      ["linux", 5, "EIO"],
      ["linux", 95, "EOPNOTSUPP"],
    ] as const;
    for (const [platform, errno, code] of terminalCases) {
      try {
        tryUnixFlockForTesting(() => -1, () => errno, 42, `/tmp/${platform}-terminal.lock`, platform);
        throw new Error(`Expected ${code} to be terminal`);
      } catch (error) {
        expect(error).toBeInstanceOf(Error);
        expect((error as Error).message).toContain(code);
        expect((error as Error & { cause?: { code?: string; errno?: number; syscall?: string } }).cause).toMatchObject({
          code,
          errno,
          syscall: "flock",
        });
      }
    }

    const operations: number[] = [];
    const acquired = tryUnixFlockForTesting(
      (_fd, operation) => {
        operations.push(operation);
        return operation === 8 ? -1 : 0;
      },
      () => 5,
      42,
      "/tmp/release.lock",
      "linux",
    );
    expect(acquired).toBeDefined();
    expect(() => acquired!.release()).toThrow(/EIO/);
    expect(operations).toEqual([6, 8]);
  });

  test("uses native Windows lock handles and conventional Linux libc candidates", async () => {
    const source = await readFile(
      join(repoRoot, "plugins", "Muse", "skills", "muse", "tools", "interactive-plan", "plan-lock.ts"),
      "utf8",
    );
    expect(source).toContain("CreateFileW");
    expect(source).toContain("LockFileEx");
    expect(source).toContain("CloseHandle");
    expect(source).toContain("args: [FFIType.ptr, FFIType.u32, FFIType.u32, FFIType.ptr, FFIType.u32, FFIType.u32, FFIType.u64]");
    expect(source).toContain("returns: FFIType.u64");
    expect(source).toContain("const GENERIC_READ_WRITE = 0xc0000000");
    expect(source).toContain("const FILE_SHARE_READ_WRITE = 0x00000003");
    expect(source).toContain("const OPEN_ALWAYS = 4");
    expect(source).toContain("const LOCKFILE_EXCLUSIVE_FAIL_IMMEDIATELY = 0x00000003");
    expect(source).toContain("const FILE_FLAG_OPEN_REPARSE_POINT = 0x00200000");
    expect(source).not.toContain("FILE_SHARE_DELETE");
    expect(source).not.toContain("_get_osfhandle");
    expect(source).not.toContain("msvcrt.dll");
    expect(source.indexOf('"libc.so.6"')).toBeLessThan(source.indexOf('readFile("/proc/self/maps"'));
    expect(source).toContain("legacyBinding = await openLegacyLock(root)");
    expect(source.indexOf("directoryToken = await locking.tryLock(root)")).toBeLessThan(source.indexOf("locking.tryLegacyLock!(legacyBinding)"));
    expect(source.indexOf("CreateFileW(")).toBeLessThan(source.indexOf("for (let attempt = 0; attempt < MAX_ATTEMPTS"));
    expect(source.indexOf("for (let attempt = 0; attempt < MAX_ATTEMPTS")).toBeLessThan(source.indexOf("kernel.symbols.LockFileEx("));
    expect(source).toContain("retainedPathname.dev !== pathname.dev");
    expect(source).toContain("__error");
    expect(source).toContain("__errno_location");
    expect(source).toContain("ffiRead.i32");
    const parentSource = await readFile(join(repoRoot, "tests", "helpers", "parent-plan-lock.ts"));
    expect(createHash("sha256").update(parentSource).digest("hex")).toBe(
      "5eea7640676468fdd897a8fcb58b02993b566751c81fbaf5670953d135b38bb7",
    );
  });


  test("uses one pointer commit and cleans write, partial-write, rename, cleanup, and permission faults", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const first = await approvePlan(planDir, "first-reviewer");
      const pointer = join(planDir, ".muse-review", "current");
      const committedPointer = await readlink(pointer);
      const committedState = await readReviewState(planDir);
      const originalWriteFile = fs.writeFile;
      const originalRename = fs.rename;
      const originalRm = fs.rm;

      for (const partial of [false, true]) {
        spyOn(fs, "writeFile").mockImplementation(async (path, data, options) => {
          if (String(path).includes(".staging/agent-handoff.md")) {
            if (partial) await originalWriteFile(path, String(data).slice(0, 8), options);
            throw Object.assign(new Error(partial ? "partial write" : "write failure"), { code: partial ? "ENOSPC" : "EACCES" });
          }
          return originalWriteFile(path, data, options);
        });
        await expect(approvePlan(planDir, "faulted-reviewer")).rejects.toThrow(partial ? "partial write" : "write failure");
        expect(await readlink(pointer)).toBe(committedPointer);
        expect(await readReviewState(planDir)).toEqual(committedState);
        expect(await temporaryPublicationEntries(planDir)).toEqual([]);
        mock.restore();
      }

      spyOn(fs, "rename").mockImplementation(async (from, to) => {
        if (String(to) === pointer) throw Object.assign(new Error("rename failure"), { code: "EACCES" });
        return originalRename(from, to);
      });
      await expect(approvePlan(planDir, "rename-fault")).rejects.toThrow("rename failure");
      expect(await readlink(pointer)).toBe(committedPointer);
      mock.restore();
      await readReviewState(planDir);
      expect(await temporaryPublicationEntries(planDir)).toEqual([]);

      spyOn(fs, "writeFile").mockImplementation(async (path, data, options) => {
        if (String(path).includes(".staging/agent-handoff.md")) throw new Error("primary write failure");
        return originalWriteFile(path, data, options);
      });
      spyOn(fs, "rm").mockImplementation(async (path, options) => {
        if (String(path).endsWith(".staging")) throw new Error("cleanup failure");
        return originalRm(path, options);
      });
      await expect(approvePlan(planDir, "cleanup-fault")).rejects.toThrow("primary write failure");
      expect(await readlink(pointer)).toBe(committedPointer);
      mock.restore();
      await updateReviewState(planDir, { answers: { cleanup: "recovered" } });
      expect(await temporaryPublicationEntries(planDir)).toEqual([]);

      const bundles = join(planDir, ".muse-review", "bundles");
      await chmod(bundles, 0o500);
      try {
        await expect(approvePlan(planDir, "permission-fault")).rejects.toThrow();
      } finally {
        await chmod(bundles, 0o700);
      }
      expect((await readReviewState(planDir)).status).toBe("needs_revision");
      expect(first.status).toBe("approved");
    });
  });

  test("restores prior authority when committed bundle verification fails", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      await approvePlan(planDir, "first-reviewer");
      const store = join(planDir, ".muse-review");
      const pointer = join(store, "current");
      const priorTarget = await readlink(pointer);
      const originalRename = fs.rename;
      const originalLstat = fs.lstat;
      let publishedBundle: string | undefined;
      let failed = false;
      spyOn(fs, "rename").mockImplementation(async (from, to) => {
        const result = await originalRename(from, to);
        if (String(to) === pointer) publishedBundle = join(store, await readlink(pointer));
        return result;
      });
      spyOn(fs, "lstat").mockImplementation((async (path: PathLike, options?: object) => {
        if (!failed && publishedBundle !== undefined && String(path) === publishedBundle) {
          failed = true;
          throw new Error("post-pointer bundle stat");
        }
        return originalLstat(path, options as never);
      }) as typeof fs.lstat);

      await expect(approvePlan(planDir, "second-reviewer")).rejects.toThrow(/postcommit verification/i);

      mock.restore();
      expect(await readlink(pointer)).toBe(priorTarget);
      expect((await readReviewState(planDir)).reviewer).toBe("first-reviewer");
    });
  });

  test("fails approval without touching a replacement canonical store", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      await approvePlan(planDir, "first-reviewer");
      const store = join(planDir, ".muse-review");
      const displacedStore = join(planDir, ".muse-review.displaced");
      const pointer = join(store, "current");
      const sentinel = join(store, "operator-sentinel.txt");
      const originalRename = fs.rename;
      let replaced = false;
      spyOn(fs, "rename").mockImplementation(async (from, to) => {
        const result = await originalRename(from, to);
        if (!replaced && String(to) === pointer) {
          replaced = true;
          await originalRename(store, displacedStore);
          await mkdir(store);
          await writeFile(sentinel, "operator replacement\n");
        }
        return result;
      });

      try {
        await expect(approvePlan(planDir, "second-reviewer")).rejects.toThrow(/postcommit verification/i);
        expect(await readFile(sentinel, "utf8")).toBe("operator replacement\n");
        expect(await Bun.file(pointer).exists()).toBe(false);
      } finally {
        mock.restore();
        await rm(store, { recursive: true, force: true });
        await rename(displacedStore, store);
      }
    });
  });

  test("deletes only a quarantined abandoned bundle when its pathname is rebound", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      await readReviewState(planDir);
      const bundles = join(planDir, ".muse-review", "bundles");
      const abandoned = join(bundles, "123e4567-e89b-42d3-a456-426614174001");
      await cp(await currentBundlePath(planDir), abandoned, { recursive: true });
      const sentinel = join(abandoned, "operator-sentinel.txt");
      const originalRename = fs.rename;
      let raced = false;
      spyOn(fs, "rename").mockImplementation(async (from, to) => {
        const result = await originalRename(from, to);
        if (!raced && String(from) === abandoned && String(to).includes(".cleanup-")) {
          raced = true;
          await mkdir(abandoned);
          await writeFile(sentinel, "operator successor\n");
        }
        return result;
      });

      await readReviewState(planDir);

      expect(await readFile(sentinel, "utf8")).toBe("operator successor\n");
    });
  });

  test("returns committed approval when post-pointer bundle cleanup is deferred", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      await approvePlan(planDir, "first-reviewer");
      const originalRm = fs.rm;
      let failed = false;
      spyOn(fs, "rm").mockImplementation(async (path, options) => {
        if (!failed && String(path).includes("/bundles/") && !String(path).endsWith(".staging")) {
          failed = true;
          throw new Error("post-commit cleanup failure");
        }
        return originalRm(path, options);
      });
      const warning = spyOn(console, "warn").mockImplementation(() => undefined);

      const handoff = await approvePlan(planDir, "committed-reviewer");

      expect(handoff.status).toBe("approved");
      expect(warning).toHaveBeenCalledWith(expect.stringContaining("Approval committed; deferred review-store cleanup"));
      expect((await readReviewState(planDir)).reviewer).toBe("committed-reviewer");
      mock.restore();
      await readReviewState(planDir);
      expect(await temporaryPublicationEntries(planDir)).toEqual([]);
    });
  });

  test("replays lost and concurrent HTTP comment requests by stable identity", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const body = {
          id: "c-http-stable",
          blockId: "summary",
          anchor: "scope",
          body: "Replay this request exactly.",
        };
        const request = () => fetch(`http://localhost:${server.port}/api/comments`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "idempotency-key": body.id,
          },
          body: JSON.stringify(body),
        });
        const lostResponse = await request();
        expect(lostResponse.ok).toBe(true);
        const pointer = join(planDir, ".muse-review", "current");
        const committedTarget = await readlink(pointer);
        const [replay, concurrent] = await Promise.all([request(), request()]);
        expect(replay.status).toBe(200);
        expect(concurrent.status).toBe(200);
        expect(await replay.json()).toEqual(await concurrent.json());
        expect(await readlink(pointer)).toBe(committedTarget);
        expect(await readComments(planDir)).toHaveLength(1);

        const conflict = await fetch(`http://localhost:${server.port}/api/comments`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "idempotency-key": body.id,
          },
          body: JSON.stringify({ ...body, body: "Conflicting replay." }),
        });
        expect(conflict.status).toBe(409);
        expect(await readlink(pointer)).toBe(committedTarget);
      } finally {
        server.stop(true);
      }
    });
  });

  test("keeps cold artifact and rejected mutation requests publication-free", async () => {
    const compatibilityFiles = ["plan-state.json", "comments.json", "agent-handoff.json", "agent-handoff.md"];
    await withFixture("minimal-plan", async (planDir) => {
      await setReadinessPolicy(planDir);
      const server = await servePlan(planDir, 0);
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        for (const artifact of ["agent-handoff.json", "agent-handoff.md"]) {
          expect((await fetch(`http://localhost:${server.port}/${artifact}`)).status).toBe(404);
        }
        expect(await Bun.file(join(planDir, ".muse-review")).exists()).toBe(false);
        expect(await Promise.all(compatibilityFiles.map((file) => Bun.file(join(planDir, file)).exists()))).toEqual([false, false, false, false]);

        expect((await post(server, "/api/comments", { resolveId: "missing" })).status).toBe(404);
        expect((await post(server, "/api/approve", { reviewer: "blocked" })).status).toBe(422);
        expect(await Bun.file(join(planDir, ".muse-review")).exists()).toBe(false);
        expect(await Promise.all(compatibilityFiles.map((file) => Bun.file(join(planDir, file)).exists()))).toEqual([false, false, false, false]);
      } finally {
        server.stop(true);
      }
    });
  });

  test("approval routes reject bypasses and blockers, agree on success, and serialize races", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      await setReadinessPolicy(planDir);
      await writeFile(join(planDir, "comments.json"), JSON.stringify([{
        id: "c-durable",
        blockId: "summary",
        body: "Durable blocker",
        status: "open",
        createdAt: "2026-07-01T12:00:00.000Z",
      }]));
      const server = await servePlan(planDir, 0);
      try {
        const malformedPatches = [
          [],
          "string-patch",
          null,
          42,
          { answers: ["array-smuggled"] },
          { answers: "string-smuggled" },
          { answers: null },
          { answers: { runtime: [42] } },
          { checklist: [false, true] },
          { checklist: "string-smuggled" },
          { checklist: null },
          { checklist: { schema: "true" } },
        ];
        for (const malformedPatch of malformedPatches) {
          const response = await post(server, "/api/state", malformedPatch);
          expect(response.ok).toBe(false);
          expect(await response.text()).toMatch(/patch|object|answers|checklist/i);
        }
        expect(await readReviewState(planDir)).toMatchObject({ status: "draft", answers: {}, checklist: {} });

        for (const reviewer of [" ", 42]) {
          const invalidReviewer = await post(server, "/api/approve", { reviewer });
          expect(invalidReviewer.ok).toBe(false);
          expect(await invalidReviewer.text()).toMatch(/reviewer.*nonblank/i);
        }

        const bypass = await post(server, "/api/state", { status: "approved", approvedAt: "fake", reviewer: "attacker" });
        expect(bypass.status).toBe(409);
        expect(await bypass.text()).toMatch(/only be set through \/api\/approve/i);

        const blocked = await post(server, "/api/approve", { reviewer: "tester" });
        expect(blocked.status).toBe(422);
        expect(await blocked.text()).toMatch(/unresolved blocking comments/i);
        await post(server, "/api/comments", { resolveId: "c-durable" });

        const required = await post(server, "/api/approve", { reviewer: "tester" });
        expect(required.status).toBe(422);
        expect(await required.text()).toMatch(/runtime|schema/i);

        const [stateResponse, racedApproval] = await Promise.all([
          post(server, "/api/state", { answers: { runtime: "Bun" }, checklist: { schema: true } }),
          post(server, "/api/approve", { reviewer: "raced-reviewer" }),
        ]);
        expect(stateResponse.ok).toBe(true);
        if (!racedApproval.ok) expect(await racedApproval.text()).toMatch(/runtime|schema/i);
        expect((await readReviewState(planDir)).answers.runtime).toBe("Bun");

        const approvedResponse = await post(server, "/api/approve", { reviewer: "final-reviewer" });
        expect(approvedResponse.ok).toBe(true);
        const approved = await approvedResponse.json();
        const routedState = await (await fetch(`http://localhost:${server.port}/plan-state.json`)).json();
        const routedJson = await (await fetch(`http://localhost:${server.port}/agent-handoff.json`)).json();
        const routedMarkdown = await (await fetch(`http://localhost:${server.port}/agent-handoff.md`)).text();
        expect(routedJson).toEqual(approved);
        expect(routedState.approvedAt).toBe(approved.approvedAt);
        expect(routedMarkdown).toContain(`Approved: ${approved.approvedAt}`);

        const committedPointer = await readlink(join(planDir, ".muse-review", "current"));
        const originalWriteFile = fs.writeFile;
        spyOn(fs, "writeFile").mockImplementation(async (path, data, options) => {
          if (String(path).includes(".staging/agent-handoff.md")) throw new Error("route publication failure");
          return originalWriteFile(path, data, options);
        });
        const failedPublication = await post(server, "/api/approve", { reviewer: "faulted-route" });
        expect(failedPublication.ok).toBe(false);
        expect(await readlink(join(planDir, ".muse-review", "current"))).toBe(committedPointer);
        expect((await readReviewState(planDir)).approvedAt).toBe(approved.approvedAt);
        mock.restore();

        const reapprovedResponse = await post(server, "/api/approve", { reviewer: "second-reviewer" });
        expect(reapprovedResponse.ok).toBe(true);
        const reapproved = await reapprovedResponse.json();
        expect((await readReviewState(planDir))).toMatchObject({ approvedAt: reapproved.approvedAt, reviewer: "second-reviewer" });

        const concurrentApprovals = await Promise.all([
          post(server, "/api/approve", { reviewer: "concurrent-a" }),
          post(server, "/api/approve", { reviewer: "concurrent-b" }),
        ]);
        expect(concurrentApprovals.every((response) => response.ok)).toBe(true);
        const concurrentHandoffs = await Promise.all(concurrentApprovals.map((response) => response.json()));
        const finalHandoff = await (await fetch(`http://localhost:${server.port}/agent-handoff.json`)).json();
        expect(concurrentHandoffs).toContainEqual(finalHandoff);
        expect((await readReviewState(planDir)).approvedAt).toBe(finalHandoff.approvedAt);

        const [commentResponse] = await Promise.all([
          post(server, "/api/comments", { blockId: "summary", body: "Concurrent blocker" }),
          post(server, "/api/approve", { reviewer: "concurrent-reviewer" }),
        ]);
        expect(commentResponse.ok).toBe(true);
        expect((await readReviewState(planDir)).status).toBe("needs_revision");
        expect(await Bun.file(join(planDir, "agent-handoff.json")).exists()).toBe(false);
        expect(await Bun.file(join(planDir, "agent-handoff.md")).exists()).toBe(false);
      } finally {
        server.stop(true);
      }
    });
  });

  test("rejects foreign and null browser origins before simple mutations change authority", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      await readReviewState(planDir);
      const pointer = join(planDir, ".muse-review", "current");
      const committedPointer = await readlink(pointer);
      const committedState = await readReviewState(planDir);
      const server = await servePlan(planDir, 0);
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        for (const origin of ["https://foreign.invalid", "null"]) {
          for (const path of ["/api/state", "/api/comments", "/api/approve"]) {
            const response = await fetch(`http://localhost:${server.port}${path}`, {
              method: "POST",
              headers: { origin, "content-type": "text/plain" },
              body: "{}",
            });
            expect(response.status).toBe(403);
          }
        }
        expect(await readlink(pointer)).toBe(committedPointer);
        expect(await readReviewState(planDir)).toEqual(committedState);
      } finally {
        server.stop(true);
      }
    });
  });

  test("supports trusted originless JSON clients and rejects their non-JSON mutations", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const trusted = await post(server, "/api/state", { answers: { localCli: "supported" } });
        expect(trusted.status).toBe(200);
        expect((await trusted.json()).answers.localCli).toBe("supported");

        for (const path of ["/api/state", "/api/comments", "/api/approve"]) {
          const response = await fetch(`http://localhost:${server.port}${path}`, {
            method: "POST",
            headers: { "content-type": "text/plain" },
            body: "{}",
          });
          expect(response.status).toBe(415);
        }
      } finally {
        server.stop(true);
      }
    });
  });

  test("rejects malformed comment and state bodies with HTTP 400 and no mutation", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      try {
        const beforeState = await readReviewState(planDir);
        const beforeComments = await readComments(planDir);
        const malformedComments = [
          {},
          { blockId: 42, body: "valid" },
          { blockId: "summary", body: " " },
          { blockId: "summary", body: "valid", unknown: true },
          { resolveId: "missing", body: "mixed" },
          { resolveId: 42 },
        ];
        for (const body of malformedComments) {
          const response = await post(server, "/api/comments", body);
          expect(response.status).toBe(400);
        }
        const unknownComment = await post(server, "/api/comments", { resolveId: "missing" });
        expect(unknownComment.status).toBe(404);
        for (const body of [null, [], { unknown: true }, { answers: 42 }, { checklist: { schema: "yes" } }]) {
          const response = await post(server, "/api/state", body);
          expect(response.status).toBe(400);
        }
        expect(await readReviewState(planDir)).toEqual(beforeState);
        expect(await readComments(planDir)).toEqual(beforeComments);

        const originalWriteFile = fs.writeFile;
        spyOn(fs, "writeFile").mockImplementation(async (path, data, options) => {
          if (String(path).includes(".staging/plan-state.json")) throw new Error("operational write failure");
          return originalWriteFile(path, data, options);
        });
        const operational = await post(server, "/api/state", { answers: { valid: "shape" } });
        expect(operational.status).toBe(500);
      } finally {
        server.stop(true);
      }
    });
  });

  test("invalid approval leaves the authoritative pointer and state bytes unchanged", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      await approvePlan(planDir, "first");
      const pointer = join(planDir, ".muse-review", "current");
      const committedTarget = await readlink(pointer);
      const committedStatePath = join(planDir, ".muse-review", committedTarget, "plan-state.json");
      const committedState = await readFile(committedStatePath);
      await setReadinessPolicy(planDir);

      await expect(approvePlan(planDir, "blocked")).rejects.toThrow(/runtime|schema/i);
      expect(await readlink(pointer)).toBe(committedTarget);
      expect(await readFile(committedStatePath)).toEqual(committedState);
    });
  });

  test("fails closed on a canonical dangling current target without cleaning bundles", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      await approvePlan(planDir, "tester");
      const store = join(planDir, ".muse-review");
      const current = join(store, "current");
      const bundlesBefore = await readdir(join(store, "bundles"));
      const dangling = join("bundles", canonicalId);
      await replaceSymlink(current, dangling);

      await expect(readReviewState(planDir)).rejects.toThrow();
      expect(await readlink(current)).toBe(dangling);
      expect(await readdir(join(store, "bundles"))).toEqual(bundlesBefore);
    });
  });

  test("binds approval to exact plan, canvas, manifest, readiness, and complete state values", async () => {
    const mutations: Array<{
      setup?: (planDir: string) => Promise<void>;
      mutate: (planDir: string) => Promise<void>;
    }> = [
      {
        mutate: async (planDir) => {
          await fs.appendFile(join(planDir, "plan.mdx"), "\n<Callout id=\"unprojected\" title=\"Unprojected\">Changed.</Callout>\n");
        },
      },
      {
        mutate: async (planDir) => {
          const path = join(planDir, "plan.mdx");
          await writeFile(path, (await readFile(path, "utf8")).replace("title: Minimal Interactive Plan", "title: Changed Frontmatter"));
        },
      },
      {
        mutate: async (planDir) => {
          const path = join(planDir, "plan.mdx");
          await writeFile(path, (await readFile(path, "utf8")).replace('status="Draft"', 'status="Changed"'));
        },
      },
      { mutate: async (planDir) => writeFile(join(planDir, "canvas.mdx"), "<Callout id=\"canvas-content\">Created</Callout>\n") },
      {
        setup: async (planDir) => writeFile(join(planDir, "canvas.mdx"), "<Callout id=\"canvas-content\">Original</Callout>\n"),
        mutate: async (planDir) => writeFile(join(planDir, "canvas.mdx"), "<Callout id=\"canvas-content\">Edited</Callout>\n"),
      },
      {
        setup: async (planDir) => writeFile(join(planDir, "canvas.mdx"), "<Callout id=\"canvas-content\">Original</Callout>\n"),
        mutate: async (planDir) => rm(join(planDir, "canvas.mdx")),
      },
      {
        setup: async (planDir) => {
          await setReadinessPolicy(planDir);
          await updateReviewState(planDir, { answers: { runtime: "Bun" }, checklist: { schema: true } });
        },
        mutate: async (planDir) => {
          const path = join(planDir, "plan.mdx");
          await writeFile(path, (await readFile(path, "utf8"))
            .replace("freeform | required", "freeform | advisory")
            .replace("Schema validates | required", "Schema validates | advisory"));
        },
      },
      {
        mutate: async (planDir) => {
          const bundle = await currentBundlePath(planDir);
          const statePath = join(bundle, "plan-state.json");
          const state = JSON.parse(await readFile(statePath, "utf8")) as ReviewState;
          state.checklist.render = true;
          await writeFile(statePath, `${JSON.stringify(state, null, 2)}\n`);
        },
      },
    ];

    for (const mutation of mutations) {
      await withFixture("minimal-plan", async (planDir) => {
        await mutation.setup?.(planDir);
        await approvePlan(planDir, "tester");
        await mutation.mutate(planDir);
        expect((await readReviewState(planDir)).status).toBe("needs_revision");
        await expect(readPublishedArtifact(planDir, "agent-handoff.json")).rejects.toThrow();
        await expect(readPublishedArtifact(planDir, "agent-handoff.md")).rejects.toThrow();
      });
    }
  });

  test("revalidates approval identity through every approved read API", async () => {
    const readers = [
      async (planDir: string) => readReviewState(planDir),
      async (planDir: string) => readComments(planDir),
      async (planDir: string) => readPublishedArtifact(planDir, "agent-handoff.json"),
      async (planDir: string) => readPublishedArtifact(planDir, "agent-handoff.md"),
    ];
    for (const readApproved of readers) {
      await withFixture("minimal-plan", async (planDir) => {
        await approvePlan(planDir, "tester");
        await fs.appendFile(join(planDir, "plan.mdx"), "\nUnprojected source mutation.\n");
        await readApproved(planDir).catch(() => undefined);
        expect((await readReviewState(planDir)).status).toBe("needs_revision");
      });
    }
  });

  test("detects source mutation after immutable capture during approval and approved reads", async () => {
    for (const phase of ["approval", "read"] as const) {
      await withFixture("minimal-plan", async (planDir) => {
        if (phase === "read") await approvePlan(planDir, "tester");
        else await readReviewState(planDir);
        const pointer = join(planDir, ".muse-review", "current");
        const committedTarget = await readlink(pointer);
        const planPath = join(planDir, "plan.mdx");
        const originalWriteFile = fs.writeFile;
        let mutated = false;

        if (phase === "approval") {
          spyOn(fs, "writeFile").mockImplementation(async (path, data, options) => {
            const result = await originalWriteFile(path, data, options);
            if (!mutated && String(path).includes(".staging/agent-handoff.md")) {
              mutated = true;
              await originalWriteFile(planPath, `${await readFile(planPath, "utf8")}\nRaced source mutation.\n`);
            }
            return result;
          });
          await expect(approvePlan(planDir, "raced")).rejects.toThrow(/changed during approval/i);
          expect(await readlink(pointer)).toBe(committedTarget);
        } else {
          const originalOpen = fs.open;
          spyOn(fs, "open").mockImplementation((async (path: PathLike, flags: string | number, mode?: number) => {
            if (!mutated && String(path).includes(".muse-review/bundles/") && String(path).endsWith("/plan-state.json")) {
              mutated = true;
              await originalWriteFile(planPath, `${await readFile(planPath, "utf8")}\nRaced source mutation.\n`);
            }
            return originalOpen(path, flags, mode);
          }) as typeof fs.open);
          await expect(readReviewState(planDir)).rejects.toThrow(/changed|identity/i);
        }
        mock.restore();
      });
    }
  });

  test("restores the exact prior approval when postcommit source verification fails", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const original = await approvePlan(planDir, "first");
      const store = join(planDir, ".muse-review");
      const pointer = join(store, "current");
      const committedTarget = await readlink(pointer);
      const priorBundle = join(store, committedTarget);
      const files = ["plan-state.json", "comments.json", "agent-handoff.json", "agent-handoff.md"];
      const committedBytes = await Promise.all(files.map((file) => readFile(join(priorBundle, file))));
      const planPath = join(planDir, "plan.mdx");
      const originalRename = fs.rename;
      let mutated = false;
      spyOn(fs, "rename").mockImplementation(async (from, to) => {
        const result = await originalRename(from, to);
        if (!mutated && String(to) === pointer) {
          mutated = true;
          await writeFile(planPath, `${await readFile(planPath, "utf8")}\nPostcommit mutation.\n`);
        }
        return result;
      });

      await expect(approvePlan(planDir, "second")).rejects.toThrow(/changed during approval/i);

      expect(await readlink(pointer)).toBe(committedTarget);
      expect(await Promise.all(files.map((file) => readFile(join(priorBundle, file))))).toEqual(committedBytes);
      expect(JSON.parse(await readFile(join(priorBundle, "agent-handoff.json"), "utf8"))).toEqual(original);
    });
  });

  for (const mode of ["missing", "rebound"] as const) {
    test(`quarantines the rejected approval when the retained prior generation is ${mode}`, async () => {
      mock.restore();
      await withFixture("minimal-plan", async (planDir) => {
        await approvePlan(planDir, "first");
        const store = join(planDir, ".muse-review");
        const pointer = join(store, "current");
        const priorTarget = await readlink(pointer);
        const priorBundle = join(store, priorTarget);
        const successorSentinel = join(priorBundle, "external-successor.txt");
        const planPath = join(planDir, "plan.mdx");
        const originalRename = fs.rename;
        let replacementTarget: string | undefined;
        let replacementPointer: { dev: bigint; ino: bigint } | undefined;
        spyOn(fs, "rename").mockImplementation(async (from, to) => {
          const result = await originalRename(from, to);
          if (replacementTarget === undefined && String(to) === pointer) {
            replacementTarget = await readlink(pointer);
            const committed = await lstat(pointer, { bigint: true });
            replacementPointer = { dev: committed.dev, ino: committed.ino };
            await rm(priorBundle, { recursive: true });
            if (mode === "rebound") {
              await mkdir(priorBundle);
              await writeFile(successorSentinel, "external successor\n");
            }
            await writeFile(planPath, `${await readFile(planPath, "utf8")}\nPostcommit mutation.\n`);
          }
          return result;
        });

        let approvalError: unknown;
        try {
          await approvePlan(planDir, "second");
        } catch (error) {
          approvalError = error;
        }

        mock.restore();
        expect(approvalError).toBeInstanceOf(AggregateError);
        const rollbackFailure = approvalError as AggregateError;
        expect(rollbackFailure.message).toMatch(/prior authority could not be restored/i);
        expect(rollbackFailure.errors).toHaveLength(2);
        expect((rollbackFailure.errors[0] as Error).message).toMatch(/changed during approval/i);
        expect(replacementTarget).toBeDefined();
        expect(replacementPointer).toBeDefined();
        await expect(lstat(pointer)).rejects.toThrow();
        const quarantined = (await readdir(store))
          .filter((entry) => entry.startsWith("current.") && entry.endsWith(".invalid"));
        expect(quarantined).toHaveLength(1);
        const quarantinedPointer = join(store, quarantined[0]!);
        expect(await readlink(quarantinedPointer)).toBe(replacementTarget!);
        const quarantinedIdentity = await lstat(quarantinedPointer, { bigint: true });
        expect({ dev: quarantinedIdentity.dev, ino: quarantinedIdentity.ino }).toEqual(replacementPointer!);
        for (const file of ["plan-state.json", "comments.json", "agent-handoff.json", "agent-handoff.md"]) {
          await expect(readFile(join(planDir, file))).rejects.toThrow();
        }
        if (mode === "rebound") {
          expect(await readFile(successorSentinel, "utf8")).toBe("external successor\n");
        }
      });
    });
  }

  test("quarantines a rejected approval after legacy lock generation loss", async () => {
    if (process.platform === "win32") return;
    mock.restore();
    await withFixture("minimal-plan", async (planDir) => {
      await approvePlan(planDir, "first");
      const store = join(planDir, ".muse-review");
      const pointer = join(store, "current");
      const priorBundle = join(store, await readlink(pointer));
      const lockPath = join(planDir, ".muse-review.lock");
      const displacedLock = `${lockPath}.displaced`;
      const originalRename = fs.rename;
      let rejectedTarget: string | undefined;
      spyOn(fs, "rename").mockImplementation(async (from, to) => {
        const result = await originalRename(from, to);
        if (rejectedTarget === undefined && String(to) === pointer) {
          rejectedTarget = await readlink(pointer);
          await rm(priorBundle, { recursive: true });
          await originalRename(lockPath, displacedLock);
          await writeFile(lockPath, "replacement lock\n");
        }
        return result;
      });

      let approvalError: unknown;
      try {
        await approvePlan(planDir, "second");
      } catch (error) {
        approvalError = error;
      }

      mock.restore();
      expect(approvalError).toBeInstanceOf(AggregateError);
      const errorMessages: string[] = [];
      const collectErrorMessages = (error: unknown): void => {
        if (!(error instanceof Error)) return;
        errorMessages.push(error.message);
        if (error instanceof AggregateError) error.errors.forEach(collectErrorMessages);
      };
      collectErrorMessages(approvalError);
      expect(errorMessages.filter((message) => /review lock path generation changed/i.test(message))).toHaveLength(2);
      expect(rejectedTarget).toBeDefined();
      await expect(lstat(pointer)).rejects.toThrow();
      const quarantined = (await readdir(store))
        .filter((entry) => entry.startsWith("current.") && entry.endsWith(".invalid"));
      expect(quarantined).toHaveLength(1);
      expect(await readlink(join(store, quarantined[0]!))).toBe(rejectedTarget!);
      for (const file of ["plan-state.json", "comments.json", "agent-handoff.json", "agent-handoff.md"]) {
        await expect(readFile(join(planDir, file))).rejects.toThrow();
      }
    });
  });

  test("quarantines a rejected approval when published bundle metadata changes after commit", async () => {
    if (process.platform === "win32") return;
    mock.restore();
    await withFixture("minimal-plan", async (planDir) => {
      await approvePlan(planDir, "first");
      const store = join(planDir, ".muse-review");
      const pointer = join(store, "current");
      const lockPath = join(planDir, ".muse-review.lock");
      const displacedLock = `${lockPath}.displaced`;
      const originalRename = fs.rename;
      const originalLstat = fs.lstat;
      let rejectedTarget: string | undefined;
      let rejectedPointer: { dev: bigint; ino: bigint } | undefined;
      let metadataChanged = false;
      spyOn(fs, "rename").mockImplementation(async (from, to) => {
        const result = await originalRename(from, to);
        if (rejectedTarget === undefined && String(to) === pointer) {
          rejectedTarget = await readlink(pointer);
          const committed = await originalLstat(pointer, { bigint: true });
          rejectedPointer = { dev: committed.dev, ino: committed.ino };
        }
        return result;
      });
      spyOn(fs, "lstat").mockImplementation((async (path: PathLike, options?: object) => {
        if (!metadataChanged && rejectedTarget !== undefined && String(path) === planDir) {
          metadataChanged = true;
          await fs.utimes(join(store, rejectedTarget), new Date(0), new Date(0));
          await originalRename(lockPath, displacedLock);
          await writeFile(lockPath, "replacement lock\n");
        }
        return originalLstat(path, options as never);
      }) as typeof fs.lstat);

      await expect(approvePlan(planDir, "second")).rejects.toThrow();

      mock.restore();
      expect(rejectedTarget).toBeDefined();
      expect(rejectedPointer).toBeDefined();
      await expect(lstat(pointer)).rejects.toThrow();
      const quarantined = (await readdir(store))
        .filter((entry) => entry.startsWith("current.") && entry.endsWith(".invalid"));
      expect(quarantined).toHaveLength(1);
      const quarantinedPointer = join(store, quarantined[0]!);
      expect(await readlink(quarantinedPointer)).toBe(rejectedTarget!);
      const quarantinedIdentity = await lstat(quarantinedPointer, { bigint: true });
      expect({ dev: quarantinedIdentity.dev, ino: quarantinedIdentity.ino }).toEqual(rejectedPointer!);
      const recoveredState = await readReviewState(planDir);
      expect(recoveredState.status).toBe("needs_revision");
      expect(recoveredState.reviewer).toBeUndefined();
      await expect(readPublishedArtifact(planDir, "agent-handoff.json")).rejects.toThrow(
        /no coherent approved handoff/i,
      );
      await expect(readPublishedArtifact(planDir, "agent-handoff.md")).rejects.toThrow(
        /no coherent approved handoff/i,
      );
    });
  });

  test("recovers a rejected approval when postcommit verification loses legacy ownership", async () => {
    if (process.platform === "win32") return;
    mock.restore();
    await withFixture("minimal-plan", async (planDir) => {
      await readReviewState(planDir);
      const store = join(planDir, ".muse-review");
      const pointer = join(store, "current");
      const lockPath = join(planDir, ".muse-review.lock");
      const displacedLock = `${lockPath}.displaced`;
      const originalRename = fs.rename;
      let faultInjected = false;

      spyOn(fs, "rename").mockImplementation(async (from, to) => {
        const result = await originalRename(from, to);
        if (!faultInjected && String(from).endsWith(".pointer") && String(to) === pointer) {
          faultInjected = true;
          const committedBundle = join(store, await readlink(pointer));
          await fs.utimes(committedBundle, new Date(0), new Date(0));
          await originalRename(lockPath, displacedLock);
          await writeFile(lockPath, "replacement lock\n");
        }
        return result;
      });

      await expect(approvePlan(planDir, "rejected-reviewer")).rejects.toThrow();
      expect(faultInjected).toBe(true);

      mock.restore();
      const recoveredState = await readReviewState(planDir);
      expect(recoveredState.status).toBe("needs_revision");
      expect(recoveredState.reviewer).toBeUndefined();
      expect(await readComments(planDir)).toEqual([]);
      await expect(readPublishedArtifact(planDir, "agent-handoff.json")).rejects.toThrow(
        /no coherent approved handoff/i,
      );
      await expect(readPublishedArtifact(planDir, "agent-handoff.md")).rejects.toThrow(
        /no coherent approved handoff/i,
      );

      const rootState = JSON.parse(await readFile(join(planDir, "plan-state.json"), "utf8")) as ReviewState;
      expect(rootState.status).toBe("needs_revision");
      expect(rootState.reviewer).toBeUndefined();
      expect(JSON.parse(await readFile(join(planDir, "comments.json"), "utf8"))).toEqual([]);
      await expect(readFile(join(planDir, "agent-handoff.json"), "utf8")).rejects.toThrow();
      await expect(readFile(join(planDir, "agent-handoff.md"), "utf8")).rejects.toThrow();
    });
  });

  async function verifyRejectedApprovalSuccessorRestoration(successorUsesRejectedBundle: boolean): Promise<void> {
    if (process.platform === "win32") return;
    mock.restore();
    await withFixture("minimal-plan", async (planDir) => {
      await approvePlan(planDir, "first");
      const store = join(planDir, ".muse-review");
      const pointer = join(store, "current");
      const priorBundle = join(store, await readlink(pointer));
      let successorTarget = "bundles/00000000-0000-4000-8000-000000000001";
      let successorBundle = join(store, successorTarget);
      if (!successorUsesRejectedBundle) await cp(priorBundle, successorBundle, { recursive: true });
      const lockPath = join(planDir, ".muse-review.lock");
      const displacedLock = `${lockPath}.displaced`;
      const rejectedQuarantine = join(store, "current.00000000-0000-4000-8000-000000000002.invalid");
      const originalRename = fs.rename;
      let rejectedTarget: string | undefined;
      let rejectedPointer: { dev: bigint; ino: bigint } | undefined;
      let successorPointer: { dev: bigint; ino: bigint } | undefined;
      let raced = false;
      spyOn(fs, "rename").mockImplementation(async (from, to) => {
        if (
          rejectedTarget !== undefined
          && !raced
          && String(from) === pointer
          && String(to).startsWith(`${pointer}.`)
          && String(to).endsWith(".invalid")
        ) {
          raced = true;
          const rejected = await lstat(pointer, { bigint: true });
          rejectedPointer = { dev: rejected.dev, ino: rejected.ino };
          await originalRename(pointer, rejectedQuarantine);
          if (successorUsesRejectedBundle) {
            successorTarget = rejectedTarget;
            successorBundle = join(store, successorTarget);
          }
          await fs.symlink(successorTarget, pointer);
          const successor = await lstat(pointer, { bigint: true });
          successorPointer = { dev: successor.dev, ino: successor.ino };
        }
        const result = await originalRename(from, to);
        if (rejectedTarget === undefined && String(to) === pointer) {
          rejectedTarget = await readlink(pointer);
          await rm(priorBundle, { recursive: true });
          await originalRename(lockPath, displacedLock);
          await writeFile(lockPath, "replacement lock\n");
        }
        return result;
      });

      await expect(approvePlan(planDir, "second")).rejects.toThrow(/recovery was incomplete/i);

      mock.restore();
      expect(raced).toBe(true);
      expect(rejectedTarget).toBeDefined();
      expect(rejectedPointer).toBeDefined();
      expect(successorPointer).toBeDefined();
      expect(await readlink(pointer)).toBe(successorTarget);
      const successorHandoffJson = await readFile(join(successorBundle, "agent-handoff.json"), "utf8");
      const successorHandoffMarkdown = await readFile(join(successorBundle, "agent-handoff.md"), "utf8");
      expect(await readPublishedArtifact(planDir, "agent-handoff.json")).toBe(successorHandoffJson);
      expect(await readPublishedArtifact(planDir, "agent-handoff.md")).toBe(successorHandoffMarkdown);
      expect(await readFile(join(planDir, "agent-handoff.json"), "utf8")).toBe(successorHandoffJson);
      expect(await readFile(join(planDir, "agent-handoff.md"), "utf8")).toBe(successorHandoffMarkdown);
      const quarantined = (await readdir(store))
        .filter((entry) => entry.startsWith("current.") && entry.endsWith(".invalid"));
      expect(quarantined).toEqual([rejectedQuarantine.split("/").at(-1)!]);
      expect(await readlink(rejectedQuarantine)).toBe(rejectedTarget!);
      const quarantinedRejection = await lstat(rejectedQuarantine, { bigint: true });
      expect({ dev: quarantinedRejection.dev, ino: quarantinedRejection.ino }).toEqual(rejectedPointer!);
    });
  }

  test("restores a successor moved during rejected approval quarantine", async () => {
    await verifyRejectedApprovalSuccessorRestoration(false);
  });

  test("restores a same-bundle successor moved during rejected approval quarantine", async () => {
    await verifyRejectedApprovalSuccessorRestoration(true);
  });

  test("fails closed when the prior bundle is rebound at rollback commit", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      await approvePlan(planDir, "first");
      const store = join(planDir, ".muse-review");
      const pointer = join(store, "current");
      const priorBundle = join(store, await readlink(pointer));
      const planPath = join(planDir, "plan.mdx");
      const attackerSentinel = join(priorBundle, "attacker.txt");
      const originalRename = fs.rename;
      let publicationCommitted = false;
      let rollbackRaced = false;
      spyOn(fs, "rename").mockImplementation(async (from, to) => {
        if (publicationCommitted && !rollbackRaced && String(to) === pointer && String(from).endsWith(".rollback")) {
          rollbackRaced = true;
          await rm(priorBundle, { recursive: true });
          await mkdir(priorBundle);
          await writeFile(attackerSentinel, "attacker successor\n");
        }
        const result = await originalRename(from, to);
        if (!publicationCommitted && String(to) === pointer) {
          publicationCommitted = true;
          await writeFile(planPath, `${await readFile(planPath, "utf8")}\nPostcommit mutation.\n`);
        }
        return result;
      });

      await expect(approvePlan(planDir, "second")).rejects.toThrow(/prior authority could not be restored/i);

      mock.restore();
      expect(rollbackRaced).toBe(true);
      await expect(lstat(pointer)).rejects.toThrow();
      expect(await readFile(attackerSentinel, "utf8")).toBe("attacker successor\n");
    });
  });

  test("quarantines invalid approved authority until needs-revision recovery commits", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      await approvePlan(planDir, "tester");
      await fs.appendFile(join(planDir, "plan.mdx"), "\nInvalidating source edit.\n");
      const pointer = join(planDir, ".muse-review", "current");
      const originalWriteFile = fs.writeFile;
      spyOn(fs, "writeFile").mockImplementation(async (path, data, options) => {
        if (String(path).includes(".staging/plan-state.json")) throw new Error("invalidation publication failure");
        return originalWriteFile(path, data, options);
      });

      await expect(readReviewState(planDir)).rejects.toThrow("invalidation publication failure");
      await expect(lstat(pointer)).rejects.toThrow();
      await expect(readPublishedArtifact(planDir, "agent-handoff.json")).rejects.toThrow();

      mock.restore();
      expect((await readReviewState(planDir)).status).toBe("needs_revision");
      await expect(readPublishedArtifact(planDir, "agent-handoff.json")).rejects.toThrow();
    });
  });

  test("validates final generated state and handoff before replacing current", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      await readReviewState(planDir);
      const pointer = join(planDir, ".muse-review", "current");
      const committedTarget = await readlink(pointer);
      await writeFile(join(planDir, "visual-explainer.json"), JSON.stringify({ slug: "" }));

      await expect(approvePlan(planDir, "tester")).rejects.toThrow(/manifest|slug/i);
      expect(await readlink(pointer)).toBe(committedTarget);
    });
  });

  test("rejects bundle member replacement while reading from no-follow handles", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      await approvePlan(planDir, "tester");
      const bundle = await currentBundlePath(planDir);
      const statePath = join(bundle, "plan-state.json");
      const originalOpen = fs.open;
      let swapped = false;
      spyOn(fs, "open").mockImplementation((async (path, flags, mode) => {
        if (!swapped && String(path).endsWith("comments.json")) {
          swapped = true;
          const replacement = join(bundle, "replacement-state.json");
          await writeFile(replacement, await readFile(statePath));
          await fs.rename(replacement, statePath);
        }
        return originalOpen(path, flags, mode);
      }) as typeof fs.open);

      await expect(readReviewState(planDir)).rejects.toThrow(/changed|rebound/i);
    });
  });

  test("rejects pathname replacement of the current bundle directory generation", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      await approvePlan(planDir, "tester");
      const bundle = await currentBundlePath(planDir);
      const replacement = `${bundle}.replacement`;
      const displaced = `${bundle}.displaced`;
      await cp(bundle, replacement, { recursive: true });
      const originalOpen = fs.open;
      let swapped = false;
      spyOn(fs, "open").mockImplementation((async (path, flags, mode) => {
        const handle = await originalOpen(path, flags, mode);
        if (!swapped && String(path).endsWith("/comments.json") && String(path).startsWith(bundle)) {
          swapped = true;
          await fs.rename(bundle, displaced);
          await fs.rename(replacement, bundle);
        }
        return handle;
      }) as typeof fs.open);

      await expect(readReviewState(planDir)).rejects.toThrow(/generation|rebound|changed|stable regular/i);
    });
  });

  test("strictly validates approval request bodies and preserves current", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      try {
        await readReviewState(planDir);
        const pointer = join(planDir, ".muse-review", "current");
        const committedTarget = await readlink(pointer);
        const invalidBodies = [
          { reviewer: "" },
          { reviewer: " " },
          { reviewer: 42 },
          { reviewer: "valid", extra: true },
          { unknown: true },
        ];
        for (const body of invalidBodies) {
          const response = await post(server, "/api/approve", body);
          expect(response.status).toBe(400);
          expect(await response.text()).toMatch(/exactly|nonblank/i);
          expect(await readlink(pointer)).toBe(committedTarget);
        }
      } finally {
        server.stop(true);
      }
    });
  });

  test("restores mixed compatibility originals after faults at every replacement position", async () => {
    for (const failedFile of ["plan-state.json", "comments.json", "agent-handoff.json", "agent-handoff.md"] as const) {
      await withFixture("minimal-plan", async (planDir) => {
        const statePath = join(planDir, "plan-state.json");
        const commentsPath = join(planDir, "comments.json");
        const jsonPath = join(planDir, "agent-handoff.json");
        const markdownPath = join(planDir, "agent-handoff.md");
        const originalState = Buffer.from(`${JSON.stringify({
          status: "in_review",
          answers: {},
          checklist: {},
          unresolvedCommentIds: [],
        }, null, 2)}\n`);
        await writeFile(statePath, originalState);
        await writeFile(commentsPath, "[]\n");
        await writeFile(jsonPath, "operator-owned\n");
        const originalSymlink = fs.symlink;
        spyOn(fs, "symlink").mockImplementation(async (target, path, type) => {
          if (String(path) === join(planDir, failedFile)) throw new Error(`fault at ${failedFile}`);
          return originalSymlink(target, path, type);
        });

        await expect(readReviewState(planDir)).rejects.toThrow(`fault at ${failedFile}`);
        expect(await readFile(statePath)).toEqual(originalState);
        expect(await readFile(commentsPath, "utf8")).toBe("[]\n");
        expect(await readFile(jsonPath, "utf8")).toBe("operator-owned\n");
        expect(await Bun.file(markdownPath).exists()).toBe(false);
        mock.restore();
      });
    }
  });
  test("restores exact compatibility generations after post-symlink readlink faults and retries", async () => {
    for (const failedFile of ["plan-state.json", "comments.json", "agent-handoff.json", "agent-handoff.md"] as const) {
      await withFixture("minimal-plan", async (planDir) => {
        const statePath = join(planDir, "plan-state.json");
        const commentsPath = join(planDir, "comments.json");
        const jsonPath = join(planDir, "agent-handoff.json");
        const markdownPath = join(planDir, "agent-handoff.md");
        const originalState = Buffer.from(`${JSON.stringify({
          status: "in_review",
          answers: { retained: failedFile },
          checklist: {},
          unresolvedCommentIds: [],
        }, null, 2)}\n`);
        await writeFile(statePath, originalState);
        await writeFile(commentsPath, "[]\n");
        await writeFile(jsonPath, "operator-owned\n");
        const originalReadlink = fs.readlink;
        const failedPath = join(planDir, failedFile);
        let injected = false;
        spyOn(fs, "readlink").mockImplementation((async (path: PathLike) => {
          if (!injected && String(path) === failedPath && (await lstat(failedPath)).isSymbolicLink()) {
            injected = true;
            throw new Error(`post-symlink readlink fault at ${failedFile}`);
          }
          return originalReadlink(path);
        }) as typeof fs.readlink);

        await expect(readReviewState(planDir)).rejects.toThrow(`post-symlink readlink fault at ${failedFile}`);
        expect(await readFile(statePath)).toEqual(originalState);
        expect(await readFile(commentsPath, "utf8")).toBe("[]\n");
        expect(await readFile(jsonPath, "utf8")).toBe("operator-owned\n");
        expect(await Bun.file(markdownPath).exists()).toBe(false);
        expect((await readdir(planDir)).some((entry) => entry.endsWith(".legacy"))).toBe(false);

        mock.restore();
        expect((await readReviewState(planDir)).answers.retained).toBe(failedFile);
        for (const file of ["plan-state.json", "comments.json", "agent-handoff.json", "agent-handoff.md"]) {
          expect(await readlink(join(planDir, file))).toBe(join(".muse-review", "current", file));
        }
      });
    }
  });

  test("restores exact compatibility generations after post-symlink lstat faults and retries", async () => {
    for (const failedFile of ["plan-state.json", "comments.json", "agent-handoff.json", "agent-handoff.md"] as const) {
      await withFixture("minimal-plan", async (planDir) => {
        const files = ["plan-state.json", "comments.json", "agent-handoff.json", "agent-handoff.md"] as const;
        const paths = Object.fromEntries(files.map((file) => [file, join(planDir, file)])) as Record<(typeof files)[number], string>;
        const originalBytes = {
          "plan-state.json": Buffer.from(`${JSON.stringify({
            status: "in_review",
            answers: { retained: failedFile },
            checklist: {},
            unresolvedCommentIds: [],
          }, null, 2)}\n`),
          "comments.json": Buffer.from("[]\n"),
          "agent-handoff.json": Buffer.from("operator-owned\n"),
        };
        await Promise.all(Object.entries(originalBytes).map(([file, bytes]) => writeFile(paths[file as keyof typeof paths], bytes)));
        const originalStats = Object.fromEntries(
          await Promise.all(Object.keys(originalBytes).map(async (file) => [file, await lstat(paths[file as keyof typeof paths], { bigint: true })])),
        );
        const originalLstat = fs.lstat;
        let injected = false;
        spyOn(fs, "lstat").mockImplementation((async (path: PathLike, options?: object) => {
          const pathname = String(path);
          if (!injected && pathname === paths[failedFile]) {
            const stats = await originalLstat(path, options as never);
            if (stats.isSymbolicLink()) {
              injected = true;
              throw new Error(`post-symlink lstat fault at ${failedFile}`);
            }
          }
          return originalLstat(path, options as never);
        }) as typeof fs.lstat);

        await expect(readReviewState(planDir)).rejects.toThrow(/rollback|post-symlink lstat fault/i);
        for (const [file, bytes] of Object.entries(originalBytes)) {
          const path = paths[file as keyof typeof paths];
          expect(await readFile(path)).toEqual(bytes);
          const restored = await lstat(path, { bigint: true });
          const original = originalStats[file]!;
          expect([restored.dev, restored.ino]).toEqual([original.dev, original.ino]);
        }
        expect(await Bun.file(paths["agent-handoff.md"]).exists()).toBe(false);
        await expect(lstat(join(planDir, ".muse-review", "current"))).rejects.toThrow();
        await expect(lstat(join(planDir, ".muse-review", "initialized"))).rejects.toThrow();
        expect((await readdir(planDir)).some((entry) => entry.endsWith(".legacy"))).toBe(false);

        mock.restore();
        expect((await readReviewState(planDir)).answers.retained).toBe(failedFile);
        for (const file of files) {
          expect(await readlink(paths[file])).toBe(join(".muse-review", "current", file));
        }
      });
    }
  });

  test("fences state, comment, revision, resolution, and approval after callback ownership loss", async () => {
    if (process.platform === "win32") return;
    const scenarios: Array<{
      name: "state" | "comment" | "revision" | "resolution" | "approval";
      trigger: "pointer" | "cleanup";
      setup(planDir: string): Promise<void>;
      mutate(planDir: string): Promise<unknown>;
    }> = [
      {
        name: "state",
        trigger: "pointer",
        setup: async (planDir) => { await readReviewState(planDir); },
        mutate: (planDir) => updateReviewState(planDir, { answers: { fenced: "must-not-commit" } }),
      },
      {
        name: "comment",
        trigger: "pointer",
        setup: async (planDir) => { await readReviewState(planDir); },
        mutate: (planDir) => addComment(planDir, { id: "c-fenced", blockId: "summary", body: "must not commit" }),
      },
      {
        name: "revision",
        trigger: "pointer",
        setup: async (planDir) => { await approvePlan(planDir, "prior-reviewer"); },
        mutate: (planDir) => updateReviewState(planDir, { status: "needs_revision" }),
      },
      {
        name: "resolution",
        trigger: "pointer",
        setup: async (planDir) => {
          await addComment(planDir, { id: "c-resolution-fence", blockId: "summary", body: "remain open" });
        },
        mutate: (planDir) => resolveComment(planDir, "c-resolution-fence"),
      },
      {
        name: "approval",
        trigger: "cleanup",
        setup: async (planDir) => { await readReviewState(planDir); },
        mutate: (planDir) => approvePlan(planDir, "attempted-reviewer"),
      },
    ];

    for (const scenario of scenarios) {
      mock.restore();
      await withFixture("minimal-plan", async (planDir) => {
        await scenario.setup(planDir);
        const store = join(planDir, ".muse-review");
        const pointer = join(store, "current");
        const lockPath = join(planDir, ".muse-review.lock");
        const priorTarget = await readlink(pointer);
        const priorBundle = join(store, priorTarget);
        const priorFiles = (await readdir(priorBundle)).sort();
        const priorBytes = await Promise.all(priorFiles.map((file) => readFile(join(priorBundle, file))));
        const originalRename = fs.rename;
        const originalRm = fs.rm;
        let ownershipChanged = false;
        const replaceLockGeneration = async () => {
          ownershipChanged = true;
          await originalRm(lockPath);
          await writeFile(lockPath, `${scenario.name} replacement\n`);
        };

        spyOn(fs, "rename").mockImplementation(async (from, to) => {
          const result = await originalRename(from, to);
          if (!ownershipChanged && scenario.trigger === "pointer" && String(to) === pointer && String(from).endsWith(".pointer")) {
            await replaceLockGeneration();
          }
          return result;
        });
        spyOn(fs, "rm").mockImplementation(async (path, options) => {
          const result = await originalRm(path, options);
          if (!ownershipChanged && scenario.trigger === "cleanup" && String(path).includes(`${join(store, "bundles")}/.cleanup-`)) {
            await replaceLockGeneration();
          }
          return result;
        });

        await expect(scenario.mutate(planDir)).rejects.toThrow(/generation changed|lost ownership/i);
        expect(ownershipChanged).toBe(true);
        mock.restore();

        if (scenario.name === "approval") {
          await expect(lstat(pointer)).rejects.toThrow();
        } else {
          expect(await readlink(pointer)).toBe(priorTarget);
          expect((await readdir(priorBundle)).sort()).toEqual(priorFiles);
          expect(await Promise.all(priorFiles.map((file) => readFile(join(priorBundle, file))))).toEqual(priorBytes);
        }
        const state = await readReviewState(planDir);
        const comments = await readComments(planDir);
        if (scenario.name === "state") expect(state.answers.fenced).toBeUndefined();
        if (scenario.name === "comment") expect(comments.some((comment) => comment.id === "c-fenced")).toBe(false);
        if (scenario.name === "revision") expect(state).toMatchObject({ status: "approved", reviewer: "prior-reviewer" });
        if (scenario.name === "resolution") {
          expect(comments.find((comment) => comment.id === "c-resolution-fence")?.status).toBe("open");
        }
        if (scenario.name === "approval") {
          expect(state.status).not.toBe("approved");
          expect(state.reviewer).not.toBe("attempted-reviewer");
          await expect(readPublishedArtifact(planDir, "agent-handoff.json")).rejects.toThrow();
          await expect(readPublishedArtifact(planDir, "agent-handoff.md")).rejects.toThrow();
        }
      });
    }
  });

  test("serializes burst state updates so every accepted patch reaches authoritative state", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      try {
        const updates = Array.from({ length: 20 }, (_, index) => [`burst-${index}`, `value-${index}`] as const);
        const responses = await Promise.all(
          updates.map(([key, value]) => post(server, "/api/state", { answers: { [key]: value } })),
        );
        expect(responses.every((response) => response.ok)).toBe(true);
        const acceptedStates = await Promise.all(responses.map((response) => response.json() as Promise<ReviewState>));
        for (let index = 0; index < updates.length; index += 1) {
          const [key, value] = updates[index];
          expect(acceptedStates[index].answers[key]).toBe(value);
        }
        const authoritative = await readReviewState(planDir);
        expect(authoritative.answers).toEqual(Object.fromEntries(updates));
        expect(await temporaryPublicationEntries(planDir)).toEqual([]);
      } finally {
        server.stop(true);
      }
    });
  });

  test("publishes approved to needs-revision as one metadata and artifact revocation", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      try {
        await approvePlan(planDir, "reviewer");
        const pointer = join(planDir, ".muse-review", "current");
        const approvedTarget = await readlink(pointer);
        const response = await post(server, "/api/state", { status: "needs_revision" });
        expect(response.ok).toBe(true);
        const revised = await response.json() as ReviewState;
        expect(revised).toEqual({
          status: "needs_revision",
          answers: {},
          checklist: {},
          unresolvedCommentIds: [],
        });
        expect(await readlink(pointer)).not.toBe(approvedTarget);
        expect(await readReviewState(planDir)).toEqual(revised);
        for (const artifact of ["agent-handoff.json", "agent-handoff.md"]) {
          const artifactResponse = await fetch(`http://localhost:${server.port}/${artifact}`);
          expect(artifactResponse.ok).toBe(false);
        }
      } finally {
        server.stop(true);
      }
    });
  });

  test("persists a chat message and feedback item across a new generation (AF-3)", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const message = await appendChatMessage(planDir, { role: "user", body: "Please clarify the runtime choice." });
      const feedback = await addFeedback(planDir, {
        body: "Tighten this paragraph.",
        anchor: { blockId: "summary", quote: "plan", startOffset: 0 },
      });
      const generationAfterFeedback = (await readReviewSnapshot(planDir)).generation;

      await updateReviewState(planDir, { answers: { runtime: "Bun" } });

      const snapshot = await readReviewSnapshot(planDir);
      expect(snapshot.generation).not.toBe(generationAfterFeedback);
      expect(snapshot.transcript).toEqual([message]);
      expect(snapshot.feedback).toEqual([feedback]);
      expect(await readTranscript(planDir)).toEqual([message]);
      expect(await readFeedback(planDir)).toEqual([feedback]);
      expect(feedback.status).toBe("open");
    });
  });

  test("adding a chat message or feedback item does not change the approval digest (AF-3)", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const handoff = await approvePlan(planDir, "tester");
      const digestBefore = (await readReviewState(planDir)).approvalDigest;

      await appendChatMessage(planDir, { role: "agent", body: "Working on the runtime question now." });
      await addFeedback(planDir, { body: "Consider adding a fallback plan." });

      const stateAfter = await readReviewState(planDir);
      expect(stateAfter.status).toBe("approved");
      expect(stateAfter.approvalDigest).toBe(digestBefore);
      expect(stateAfter.approvalDigest).toBe(handoff.approvalDigest);
    });
  });

  test("still invalidates approval when plan-source bytes change despite persisted chat and feedback (AF-3)", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      await appendChatMessage(planDir, { role: "user", body: "Ongoing chat before the edit." });
      await addFeedback(planDir, { body: "Feedback logged before the edit." });
      const original = await approvePlan(planDir, "tester");
      const path = join(planDir, "plan.mdx");
      const source = await readFile(path, "utf8");
      await writeFile(path, source.replace("Use local MDX", "Use a changed rendering policy"));

      const revised = await readReviewState(planDir);
      expect(revised.status).toBe("needs_revision");
      expect(original.status).toBe("approved");
      expect(await readTranscript(planDir)).toHaveLength(1);
      expect(await readFeedback(planDir)).toHaveLength(1);
    });
  });

  test("never persists chat transcript or feedback into plan.mdx (AF-3)", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      await appendChatMessage(planDir, { role: "user", body: "Unique-transcript-marker-42." });
      await addFeedback(planDir, { body: "Unique-feedback-marker-99." });

      const planSource = await readFile(join(planDir, "plan.mdx"), "utf8");
      expect(planSource).not.toContain("Unique-transcript-marker-42");
      expect(planSource).not.toContain("Unique-feedback-marker-99");

      const bundle = await currentBundlePath(planDir);
      expect(JSON.parse(await readFile(join(bundle, "transcript.json"), "utf8"))).toEqual(
        expect.arrayContaining([expect.objectContaining({ body: "Unique-transcript-marker-42." })]),
      );
      expect(JSON.parse(await readFile(join(bundle, "feedback.json"), "utf8"))).toEqual(
        expect.arrayContaining([expect.objectContaining({ body: "Unique-feedback-marker-99." })]),
      );
    });
  });

  test("replays chat message and feedback creation without changing the committed snapshot", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const chatInput = { id: "m-stable-request", role: "user" as const, body: "Keep this message exactly once." };
      const feedbackInput = { id: "f-stable-request", body: "Keep this feedback exactly once." };
      const firstMessage = await appendChatMessage(planDir, chatInput);
      const firstFeedback = await addFeedback(planDir, feedbackInput);

      const [sequentialMessage, concurrentMessage] = await Promise.all([
        appendChatMessage(planDir, chatInput),
        appendChatMessage(planDir, chatInput),
      ]);
      const [sequentialFeedback, concurrentFeedback] = await Promise.all([
        addFeedback(planDir, feedbackInput),
        addFeedback(planDir, feedbackInput),
      ]);

      expect(sequentialMessage).toEqual(firstMessage);
      expect(concurrentMessage).toEqual(firstMessage);
      expect(sequentialFeedback).toEqual(firstFeedback);
      expect(concurrentFeedback).toEqual(firstFeedback);
      expect(await readTranscript(planDir)).toEqual([firstMessage]);
      expect(await readFeedback(planDir)).toEqual([firstFeedback]);

      await expect(appendChatMessage(planDir, { ...chatInput, body: "Different payload." })).rejects.toMatchObject({
        failure: "conflict",
      });
      await expect(addFeedback(planDir, { ...feedbackInput, body: "Different payload." })).rejects.toMatchObject({
        failure: "conflict",
      });
    });
  });

  test("validates chat message and feedback payloads at the exported state-store boundary", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      for (const input of [
        { role: "user", body: "" },
        { role: "narrator", body: "Body" },
      ] as unknown as { role: "user" | "agent"; body: string }[]) {
        await expect(appendChatMessage(planDir, input)).rejects.toThrow(/role|body/i);
      }
      expect(await readTranscript(planDir)).toEqual([]);

      for (const input of [
        { body: "" },
        { body: "Body", anchor: { blockId: "", quote: "text", startOffset: 0 } },
        { body: "Body", anchor: { blockId: "summary", quote: "", startOffset: 0 } },
        { body: "Body", anchor: { blockId: "summary", quote: "text", startOffset: -1 } },
      ]) {
        await expect(addFeedback(planDir, input)).rejects.toThrow(/blockId|body|quote|startOffset/i);
      }
      expect(await readFeedback(planDir)).toEqual([]);
    });
  });
});

describe("anchor re-resolution engine (AF-1)", () => {
  const QUOTE = "picked Bun for the runtime";
  const BASE_TEXT = `Intro filler that sets the scene. The team ${QUOTE}. Trailing wrap-up sentence.`;
  const ORIGINAL_OFFSET = BASE_TEXT.indexOf(QUOTE);

  test("marks exact when the quote is unchanged at its recorded offset (AF-1)", () => {
    const resolved = resolveAnchor({ blockId: "summary", quote: QUOTE, startOffset: ORIGINAL_OFFSET }, BASE_TEXT);

    expect(resolved).toEqual({ blockId: "summary", quote: QUOTE, startOffset: ORIGINAL_OFFSET, status: "exact" });
  });

  test("stays exact within a small drift window when unrelated upstream text shifts the offset (AF-1)", () => {
    const prefix = "Short lead-in. ";
    const drifted = prefix + BASE_TEXT;

    const resolved = resolveAnchor({ blockId: "summary", quote: QUOTE, startOffset: ORIGINAL_OFFSET }, drifted);

    expect(resolved.status).toBe("exact");
    expect(resolved.startOffset).toBe(ORIGINAL_OFFSET + prefix.length);
  });

  test("marks moved when the quote appears elsewhere in the block, away from the recorded offset (AF-1)", () => {
    const relocated = "Padding text so the quote lands far from its original offset. ".repeat(2) + QUOTE + " Trailing.";

    const resolved = resolveAnchor({ blockId: "summary", quote: QUOTE, startOffset: 0 }, relocated);

    expect(resolved.status).toBe("moved");
    expect(resolved.startOffset).toBe(relocated.indexOf(QUOTE));
  });

  test("marks orphaned and keeps the original quote/offset when the quote is no longer present (AF-1)", () => {
    const rewritten = "The team switched frameworks entirely; no trace of the old wording remains.";

    const resolved = resolveAnchor({ blockId: "summary", quote: QUOTE, startOffset: ORIGINAL_OFFSET }, rewritten);

    expect(resolved).toEqual({ blockId: "summary", quote: QUOTE, startOffset: ORIGINAL_OFFSET, status: "orphaned" });
  });

  test("treats an empty or whitespace-only quote as orphaned (AF-1)", () => {
    for (const quote of ["", "   ", "\n\t"]) {
      const resolved = resolveAnchor({ blockId: "summary", quote, startOffset: 0 }, "Any block text at all.");

      expect(resolved.status).toBe("orphaned");
    }
  });

  test("resolves without crashing when the recorded offset is past the end of the current text (AF-1)", () => {
    const resolved = resolveAnchor({ blockId: "summary", quote: QUOTE, startOffset: 9_999 }, BASE_TEXT);

    expect(resolved.status).toBe("moved");
    expect(resolved.startOffset).toBe(ORIGINAL_OFFSET);
  });

  test("picks the occurrence closest to the recorded offset when the quote repeats (AF-1)", () => {
    const repeated = `${QUOTE}${" filler ".repeat(3)}${QUOTE}${" more filler ".repeat(6)}${QUOTE}`;
    const firstIndex = repeated.indexOf(QUOTE);
    const secondIndex = repeated.indexOf(QUOTE, firstIndex + 1);

    const resolved = resolveAnchor({ blockId: "summary", quote: QUOTE, startOffset: secondIndex + 2 }, repeated);

    expect(resolved.startOffset).toBe(secondIndex);
    expect(resolved.status).toBe("exact");
  });

  test("resolveAnchors keeps an orphaned anchor's feedback item instead of dropping it, and passes unanchored items through (AF-1)", () => {
    const anchoredItem: FeedbackItem = {
      id: "f-1",
      body: "Tighten this.",
      status: "open",
      createdAt: "2024-01-01T00:00:00Z",
      anchor: { blockId: "summary", quote: QUOTE, startOffset: ORIGINAL_OFFSET },
    };
    const unanchoredItem: FeedbackItem = {
      id: "f-2",
      body: "General note.",
      status: "open",
      createdAt: "2024-01-01T00:00:00Z",
    };

    const resolved = resolveAnchors(
      [anchoredItem, unanchoredItem],
      (blockId) => (blockId === "summary" ? "Nothing here resembles the old wording anymore." : ""),
    );

    expect(resolved).toHaveLength(2);
    expect(resolved[0].id).toBe("f-1");
    expect(resolved[0].anchor?.status).toBe("orphaned");
    expect(resolved[1]).toEqual(unanchoredItem);
  });
});

interface CapturedAnchor {
  blockId: string;
  quote: string;
  startOffset: number;
}

function captureAnchor(window: Window): CapturedAnchor | null {
  return (window as unknown as { __museAnchoring: { captureSelectionAnchor(): CapturedAnchor | null } })
    .__museAnchoring.captureSelectionAnchor();
}

function selectTextRange(window: Window, node: HappyNode, start: number, end: number): void {
  const range = window.document.createRange();
  range.setStart(node, start);
  range.setEnd(node, end);
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
}

function installAnchoringScript(bodyHtml: string): Window {
  const window = new Window();
  window.document.write(`<!doctype html><html><body>${bodyHtml}</body></html>`);
  const install = new Function(
    "window",
    "document",
    "CSS",
    "HTMLElement",
    "HTMLInputElement",
    interactivePlanInteractionScript,
  ) as (...args: unknown[]) => void;
  install(window, window.document, window.CSS, window.HTMLElement, window.HTMLInputElement);
  return window;
}

describe("text-selection capture in the review client (AF-1)", () => {
  test("captures blockId, quote, and a .ve-ip-body-relative startOffset for a selection inside a block (AF-1)", () => {
    const block = renderBlock(
      { id: "summary", type: "Callout", props: {}, body: "Hello world, this plan needs a nudge." },
      { staticMode: false },
    );
    const window = installAnchoringScript(block);
    const paragraph = queryHtml(window.document, "#summary .ve-ip-body p")!;
    const bodyText = paragraph.textContent!;
    const start = bodyText.indexOf("world");
    selectTextRange(window, paragraph.firstChild!, start, start + "world".length);

    expect(captureAnchor(window)).toEqual({ blockId: "summary", quote: "world", startOffset: start });
  });

  test("computes startOffset relative to .ve-ip-body only, excluding the block label and title (AF-1)", () => {
    const block = renderBlock(
      { id: "summary", type: "Callout", props: { title: "Custom heading" }, body: "Second sentence follows." },
      { staticMode: false },
    );
    const window = installAnchoringScript(block);
    const paragraph = queryHtml(window.document, "#summary .ve-ip-body p")!;
    selectTextRange(window, paragraph.firstChild!, 0, "Second".length);

    expect(captureAnchor(window)).toEqual({ blockId: "summary", quote: "Second", startOffset: 0 });
  });

  test("returns null for a collapsed selection (AF-1)", () => {
    const block = renderBlock({ id: "summary", type: "Callout", props: {}, body: "Some content here." }, { staticMode: false });
    const window = installAnchoringScript(block);
    const paragraph = queryHtml(window.document, "#summary .ve-ip-body p")!;
    selectTextRange(window, paragraph.firstChild!, 2, 2);

    expect(captureAnchor(window)).toBeNull();
  });

  test("returns null when the selection falls outside any [data-block-id] element (AF-1)", () => {
    const window = installAnchoringScript('<p id="outside">Not inside a block.</p>');
    const paragraph = queryHtml(window.document, "#outside")!;
    selectTextRange(window, paragraph.firstChild!, 0, "Not".length);

    expect(captureAnchor(window)).toBeNull();
  });
});

interface CapturedSseEvent {
  event: string;
  data: unknown;
}

async function collectSseEvents(
  response: Response,
  shouldStop: (events: CapturedSseEvent[]) => boolean,
  timeoutMs = 4000,
): Promise<CapturedSseEvent[]> {
  if (!response.body) throw new Error("SSE response did not include a readable body");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  const events: CapturedSseEvent[] = [];
  const deadline = Date.now() + timeoutMs;
  try {
    while (!shouldStop(events)) {
      if (Date.now() > deadline) throw new Error(`Timed out collecting SSE events; got ${JSON.stringify(events)}`);
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let separatorIndex: number;
      while ((separatorIndex = buffer.indexOf("\n\n")) !== -1) {
        const rawEvent = buffer.slice(0, separatorIndex);
        buffer = buffer.slice(separatorIndex + 2);
        const eventLine = rawEvent.split("\n").find((line) => line.startsWith("event: "));
        const dataLine = rawEvent.split("\n").find((line) => line.startsWith("data: "));
        if (eventLine && dataLine) {
          events.push({ event: eventLine.slice("event: ".length), data: JSON.parse(dataLine.slice("data: ".length)) });
        }
      }
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
  return events;
}

describe("interactive plan live transport", () => {
  async function currentGeneration(server: { port: number | undefined }): Promise<string> {
    if (server.port === undefined) throw new Error("Test server did not bind a port");
    const response = await fetch(`http://localhost:${server.port}/plan-state.json`);
    const generation = response.headers.get("x-muse-review-generation");
    if (!generation) throw new Error("Missing x-muse-review-generation header");
    return generation;
  }

  test("resolves a parked wait once a mutation publishes a new generation (CR-1)", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}`;
        const since = await currentGeneration(server);

        const waitPromise = fetch(`${baseUrl}/api/wait?since=${since}`);
        await new Promise((resolve) => setTimeout(resolve, 20));

        await addComment(planDir, { id: "c-wait-1", blockId: "summary", body: "Wake the waiter." });

        const response = await waitPromise;
        expect(response.ok).toBe(true);
        const body = await response.json() as { generation: string };
        expect(body.generation).not.toBe(since);
        expect(response.headers.get("x-muse-review-generation")).toBe(body.generation);
      } finally {
        server.stop(true);
      }
    });
  });

  test("wakes two concurrent parked waiters from a single mutation", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}`;
        const since = await currentGeneration(server);

        const waitA = fetch(`${baseUrl}/api/wait?since=${since}`);
        const waitB = fetch(`${baseUrl}/api/wait?since=${since}`);
        await new Promise((resolve) => setTimeout(resolve, 20));

        await addComment(planDir, { id: "c-wait-2", blockId: "summary", body: "Wake both waiters." });

        const [responseA, responseB] = await Promise.all([waitA, waitB]);
        expect(responseA.ok).toBe(true);
        expect(responseB.ok).toBe(true);
        const [bodyA, bodyB] = await Promise.all([
          responseA.json() as Promise<{ generation: string }>,
          responseB.json() as Promise<{ generation: string }>,
        ]);
        expect(bodyA.generation).not.toBe(since);
        expect(bodyA.generation).toBe(bodyB.generation);
      } finally {
        server.stop(true);
      }
    });
  });

  test("returns 503 for the 65th concurrently parked wait request", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}`;
        const since = await currentGeneration(server);

        const waiters = Array.from({ length: 64 }, () => fetch(`${baseUrl}/api/wait?since=${since}`));
        // 64 concurrent requests each briefly contend for the review store's file lock (10ms poll
        // interval) before they can park, so give that serialization real headroom.
        await new Promise((resolve) => setTimeout(resolve, 800));

        const overflow = await fetch(`${baseUrl}/api/wait?since=${since}`);
        expect(overflow.status).toBe(503);

        await addComment(planDir, { id: "c-wait-cap", blockId: "summary", body: "Release the cap." });
        const responses = await Promise.all(waiters);
        expect(responses.every((response) => response.ok)).toBe(true);
      } finally {
        server.stop(true);
      }
    });
  }, 15000);

  test("returns immediately from /api/wait when since is already stale", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}`;
        const staleGeneration = await currentGeneration(server);

        await addComment(planDir, { id: "c-wait-stale", blockId: "summary", body: "Advance the generation first." });

        const response = await fetch(`${baseUrl}/api/wait?since=${staleGeneration}`);
        expect(response.ok).toBe(true);
        const body = await response.json() as { generation: string };
        expect(body.generation).not.toBe(staleGeneration);
      } finally {
        server.stop(true);
      }
    });
  });

  test("streams presence transitions over SSE as a wait parks and is delivered", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}`;
        const eventsResponse = await fetch(`${baseUrl}/api/events`);
        expect(eventsResponse.headers.get("content-type")).toContain("text/event-stream");

        const since = await currentGeneration(server);
        // 4 presence events: waiting (initial) -> listening (parked) -> working (delivered) -> listening (reparked).
        const eventsPromise = collectSseEvents(
          eventsResponse,
          (events) => events.filter((event) => event.event === "presence").length >= 4,
        );

        const waitPromise = fetch(`${baseUrl}/api/wait?since=${since}`);
        await new Promise((resolve) => setTimeout(resolve, 20));
        await addComment(planDir, { id: "c-wait-sse", blockId: "summary", body: "Trigger presence transitions." });
        const waitResponse = await waitPromise;
        const { generation: nextGeneration } = await waitResponse.json() as { generation: string };

        // Repark against the now-current generation so presence is observed returning to "listening".
        // Fire-and-forget: its own response doesn't matter here, and the server may already have
        // stopped (in this test's `finally`) by the time this connection would otherwise settle.
        void fetch(`${baseUrl}/api/wait?since=${nextGeneration}`).catch(() => undefined);

        const events = await eventsPromise;
        const presenceStates = events
          .filter((event) => event.event === "presence")
          .map((event) => (event.data as { presence: string }).presence);
        expect(presenceStates).toEqual(["waiting", "listening", "working", "listening"]);
      } finally {
        server.stop(true);
      }
    });
  });

  test("presence returns to waiting (not stuck at listening) when a parked wait is aborted", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}`;
        const eventsResponse = await fetch(`${baseUrl}/api/events`);
        const since = await currentGeneration(server);
        // 3 presence events: waiting (initial) -> listening (parked) -> waiting (aborted).
        const eventsPromise = collectSseEvents(
          eventsResponse,
          (events) => events.filter((event) => event.event === "presence").length >= 3,
        );

        const controller = new AbortController();
        const waitPromise = fetch(`${baseUrl}/api/wait?since=${since}`, { signal: controller.signal }).catch(() => undefined);
        await new Promise((resolve) => setTimeout(resolve, 20));
        controller.abort();
        await waitPromise;

        const events = await eventsPromise;
        const presenceStates = events
          .filter((event) => event.event === "presence")
          .map((event) => (event.data as { presence: string }).presence);
        expect(presenceStates).toEqual(["waiting", "listening", "waiting"]);
      } finally {
        server.stop(true);
      }
    });
  });

  test("presence demotes from working back to waiting when the agent never re-parks, then returns to listening on a fresh park", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      setIdleDemotionMsForTesting(30);
      try {
        const server = await servePlan(planDir, 0);
        try {
          if (server.port === undefined) throw new Error("Test server did not bind a port");
          const baseUrl = `http://localhost:${server.port}`;
          const eventsResponse = await fetch(`${baseUrl}/api/events`);
          const since = await currentGeneration(server);
          // waiting (initial) -> listening (parked) -> working (delivered) -> waiting (idle-demoted,
          // no re-park) -> listening (a later park proves the demotion wasn't a one-way dead end).
          const eventsPromise = collectSseEvents(
            eventsResponse,
            (events) => events.filter((event) => event.event === "presence").length >= 5,
          );

          const waitPromise = fetch(`${baseUrl}/api/wait?since=${since}`);
          await new Promise((resolve) => setTimeout(resolve, 20));
          await addComment(planDir, { id: "c-idle-demote", blockId: "summary", body: "Deliver then go idle." });
          const waitResponse = await waitPromise;
          const { generation: nextGeneration } = await waitResponse.json() as { generation: string };

          // Deliberately do NOT re-park immediately; wait past the (shortened) idle-demotion
          // window before parking again, so the demotion-then-recovery sequence is observed.
          await new Promise((resolve) => setTimeout(resolve, 80));
          void fetch(`${baseUrl}/api/wait?since=${nextGeneration}`).catch(() => undefined);

          const events = await eventsPromise;
          const presenceStates = events
            .filter((event) => event.event === "presence")
            .map((event) => (event.data as { presence: string }).presence);
          expect(presenceStates).toEqual(["waiting", "listening", "working", "waiting", "listening"]);
        } finally {
          server.stop(true);
        }
      } finally {
        setIdleDemotionMsForTesting();
      }
    });
  });

  test("the idle-demotion timer is cleared on releaseSession and does not leak past server shutdown", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      setIdleDemotionMsForTesting(20);
      try {
        const server = await servePlan(planDir, 0);
        let stopped = false;
        try {
          if (server.port === undefined) throw new Error("Test server did not bind a port");
          const baseUrl = `http://localhost:${server.port}`;
          const since = await currentGeneration(server);

          const waitPromise = fetch(`${baseUrl}/api/wait?since=${since}`);
          await new Promise((resolve) => setTimeout(resolve, 20));
          await addComment(planDir, { id: "c-idle-leak", blockId: "summary", body: "Arm the idle-demotion timer." });
          await waitPromise; // delivered -> "working"; the idle-demotion timer is now armed.

          const clearTimeoutSpy = spyOn(globalThis, "clearTimeout");
          server.stop(true);
          stopped = true;
          // releaseSession must have cleared the armed idle-demotion timer as one of its releasers'
          // terminal-path cleanups, not merely left it to fire later against a deleted session.
          expect(clearTimeoutSpy).toHaveBeenCalled();
        } finally {
          if (!stopped) server.stop(true);
        }
      } finally {
        setIdleDemotionMsForTesting();
      }
    });
  });

  test("releases a parked wait request when the server stops instead of hanging", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}`;
        const since = await currentGeneration(server);

        const waitPromise = fetch(`${baseUrl}/api/wait?since=${since}`);
        await new Promise((resolve) => setTimeout(resolve, 20));

        server.stop(true);

        const outcome = await Promise.race([
          waitPromise.then((response) => ({ kind: "settled" as const, response })).catch(() => ({ kind: "settled" as const, response: undefined })),
          new Promise<{ kind: "timeout" }>((resolve) => setTimeout(() => resolve({ kind: "timeout" }), 3000)),
        ]);
        expect(outcome.kind).toBe("settled");
      } finally {
        server.stop(true);
      }
    });
  });

  test("POST /api/chat persists a user message readable via transcript (CR-1)", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}`;

        const response = await fetch(`${baseUrl}/api/chat`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ body: "Can you clarify the runtime choice?" }),
        });
        expect(response.ok).toBe(true);
        const created = await response.json() as { id: string; role: string; body: string };
        expect(created.role).toBe("user");
        expect(created.body).toBe("Can you clarify the runtime choice?");

        const transcript = await readTranscript(planDir);
        expect(transcript).toHaveLength(1);
        expect(transcript[0]).toMatchObject({ role: "user", body: "Can you clarify the runtime choice?" });

        const getResponse = await fetch(`${baseUrl}/api/chat`);
        expect(getResponse.ok).toBe(true);
        expect(await getResponse.json()).toEqual(transcript);
      } finally {
        server.stop(true);
      }
    });
  });

  test("rejects a chat body that isn't exactly { body: nonblank string }", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}`;

        for (const payload of [{}, { body: "" }, { body: "hi", extra: true }, { body: 3 }]) {
          const response = await fetch(`${baseUrl}/api/chat`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(payload),
          });
          expect(response.status).toBe(400);
        }
      } finally {
        server.stop(true);
      }
    });
  });

  test("POST /api/agent-reply persists an agent message and broadcasts an agent-reply SSE event", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}`;
        const eventsResponse = await fetch(`${baseUrl}/api/events`);
        const eventsPromise = collectSseEvents(
          eventsResponse,
          (events) => events.some((event) => event.event === "agent-reply"),
        );

        const response = await fetch(`${baseUrl}/api/agent-reply`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ body: "Using Bun for the runtime." }),
        });
        expect(response.ok).toBe(true);
        const created = await response.json() as { id: string; role: string; body: string };
        expect(created.role).toBe("agent");

        const transcript = await readTranscript(planDir);
        expect(transcript).toHaveLength(1);
        expect(transcript[0]).toMatchObject({ role: "agent", body: "Using Bun for the runtime." });

        const events = await eventsPromise;
        const agentReplyEvent = events.find((event) => event.event === "agent-reply");
        expect(agentReplyEvent?.data).toMatchObject({ type: "agent-reply", role: "agent", body: "Using Bun for the runtime.", id: created.id });
      } finally {
        server.stop(true);
      }
    });
  });
});

describe("anchored feedback endpoint (AF-4)", () => {
  test("POST /api/feedback persists an anchored feedback item, readable via readFeedback and GET /api/feedback (AF-4)", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}`;

        const response = await fetch(`${baseUrl}/api/feedback`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            body: "Tighten the runtime rationale.",
            anchor: { blockId: "summary", quote: "Muse interactive pipeline", startOffset: 45 },
          }),
        });
        expect(response.ok).toBe(true);
        const created = await response.json() as FeedbackItem;
        expect(created).toMatchObject({
          body: "Tighten the runtime rationale.",
          status: "open",
          anchor: { blockId: "summary", quote: "Muse interactive pipeline", startOffset: 45 },
        });

        const stored = await readFeedback(planDir);
        expect(stored).toEqual([created]);

        const getResponse = await fetch(`${baseUrl}/api/feedback`);
        expect(getResponse.ok).toBe(true);
        expect(await getResponse.json()).toEqual(stored);
      } finally {
        server.stop(true);
      }
    });
  });

  test("persists feedback without an anchor as a general note", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}`;

        const response = await fetch(`${baseUrl}/api/feedback`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ body: "General note for the agent." }),
        });
        expect(response.ok).toBe(true);
        const created = await response.json() as FeedbackItem;
        expect(created.anchor).toBeUndefined();

        const stored = await readFeedback(planDir);
        expect(stored).toEqual([created]);
      } finally {
        server.stop(true);
      }
    });
  });

  test("rejects a feedback body missing a nonblank body or with a malformed anchor", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}`;

        for (const payload of [
          {},
          { body: "" },
          { body: "hi", extra: true },
          { body: "hi", anchor: { blockId: "", quote: "x", startOffset: 0 } },
          { body: "hi", anchor: { blockId: "summary", quote: "", startOffset: 0 } },
          { body: "hi", anchor: { blockId: "summary", quote: "x", startOffset: -1 } },
        ]) {
          const response = await fetch(`${baseUrl}/api/feedback`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(payload),
          });
          expect(response.status).toBe(400);
        }

        expect(await readFeedback(planDir)).toEqual([]);
      } finally {
        server.stop(true);
      }
    });
  });
});

describe("interactive plan chat drawer (client)", () => {
  test("renders in both themes, loads the existing transcript, sends optimistically, and renders a live agent reply", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      await appendChatMessage(planDir, { role: "agent", body: "Ready when you are." });
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);
        const eventSource = trackedFakeEventSourceCtor();

        window = installReviewClient(html, baseUrl, tracker.fetch, () => null, { eventSourceCtor: eventSource.ctor });
        // hydrateChat's GET /api/chat plus hydrateReviewState's GET plan-state.json + comments.json.
        await settleClientRequests(tracker, 3);

        const drawer = window.document.querySelector("[data-chat-drawer]");
        expect(drawer).not.toBeNull();
        expect(window.document.querySelector("[data-chat-panel]")?.hasAttribute("hidden")).toBe(true);

        const messagesBefore = [...window.document.querySelectorAll("[data-chat-messages] .ve-ip-chat-message")];
        expect(messagesBefore).toHaveLength(1);
        expect(messagesBefore[0].className).toContain("ve-ip-chat-message--agent");
        expect(messagesBefore[0].textContent).toContain("Ready when you are.");

        // Renders without error in both themes.
        expect(window.document.documentElement.getAttribute("data-theme")).toBe("light");
        window.document.documentElement.dataset.theme = "dark";
        expect(window.document.querySelector("[data-chat-drawer]")).not.toBeNull();

        const input = window.document.querySelector("[data-chat-input]") as HappyHTMLElement & { value: string };
        input.value = "What's next?";
        const composer = window.document.querySelector("[data-chat-composer]");
        composer!.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));

        const optimistic = [...window.document.querySelectorAll("[data-chat-messages] .ve-ip-chat-message--user")];
        expect(optimistic).toHaveLength(1);
        expect(optimistic[0].textContent).toContain("What's next?");
        expect(input.value).toBe("");

        await settleClientRequests(tracker, 4);
        const transcript = await readTranscript(planDir);
        expect(transcript.map((message) => message.body)).toEqual(["Ready when you are.", "What's next?"]);

        expect(eventSource.instances).toHaveLength(1);
        expect(eventSource.instances[0]!.url).toBe("/api/events");
        eventSource.instances[0]!.emit("agent-reply", {
          type: "agent-reply",
          id: "m-live-reply",
          role: "agent",
          body: "Incoming live reply.",
          at: new Date().toISOString(),
        });

        const liveReply = [...window.document.querySelectorAll("[data-chat-messages] .ve-ip-chat-message--agent")]
          .find((message) => message.textContent?.includes("Incoming live reply."));
        expect(liveReply).not.toBeUndefined();
        expect(window.document.querySelector("[data-chat-unread]")?.hasAttribute("hidden")).toBe(false);
        expect(window.document.querySelector("[data-chat-unread]")?.textContent).toBe("1");
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("open/collapsed state persists across reload via localStorage", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);

        window = installReviewClient(html, baseUrl, tracker.fetch);
        await settleClientRequests(tracker, 3);

        expect(window.document.querySelector("[data-chat-panel]")?.hasAttribute("hidden")).toBe(true);
        const toggle = window.document.querySelector("[data-chat-toggle]");
        toggle!.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));
        expect(window.document.querySelector("[data-chat-panel]")?.hasAttribute("hidden")).toBe(false);
        expect(window.localStorage.getItem("ve-ip-chat-open")).toBe("true");

        const messages = window.document.querySelector("[data-chat-messages]") as HappyHTMLElement & { scrollTop: number };
        messages.scrollTop = 42;
        messages.dispatchEvent(new window.Event("scroll", { bubbles: false }));
        expect(window.localStorage.getItem("ve-ip-chat-scroll")).toBe("42");

        const secondTracker = trackClientFetch(baseUrl);
        const reloaded = installReviewClient(html, baseUrl, secondTracker.fetch, () => null, {
          presetLocalStorage: {
            "ve-ip-chat-open": window.localStorage.getItem("ve-ip-chat-open")!,
            "ve-ip-chat-scroll": window.localStorage.getItem("ve-ip-chat-scroll")!,
          },
        });
        try {
          await settleClientRequests(secondTracker, 3);
          expect(reloaded.document.querySelector("[data-chat-panel]")?.hasAttribute("hidden")).toBe(false);
        } finally {
          reloaded.close();
        }
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("presence indicator gates the send control across waiting/listening/working transitions (CR-2)", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);
        const eventSource = trackedFakeEventSourceCtor();

        window = installReviewClient(html, baseUrl, tracker.fetch, () => null, { eventSourceCtor: eventSource.ctor });
        await settleClientRequests(tracker, 3);

        const presence = window.document.querySelector("[data-chat-presence]") as HappyHTMLElement;
        const presenceLabel = window.document.querySelector("[data-chat-presence-label]");
        const hint = window.document.querySelector("[data-chat-hint]") as HappyHTMLElement;
        const send = window.document.querySelector("[data-chat-send]") as HappyHTMLElement & { disabled: boolean };
        const input = window.document.querySelector("[data-chat-input]") as HappyHTMLElement & { disabled: boolean; value: string };
        const composer = window.document.querySelector("[data-chat-composer]");
        expect(eventSource.instances).toHaveLength(1);

        // Defensive default before any SSE frame arrives: unknown/no agent, not "working".
        expect(presence.getAttribute("data-presence-state")).toBe("waiting");
        expect(presenceLabel?.textContent).toBe("No agent connected");
        expect(hint.hasAttribute("hidden")).toBe(false);
        expect(send.disabled).toBe(false);
        expect(input.disabled).toBe(false);

        eventSource.instances[0]!.emit("presence", { type: "presence", presence: "listening" });
        expect(presence.getAttribute("data-presence-state")).toBe("listening");
        expect(presenceLabel?.textContent).toBe("Agent listening");
        expect(hint.hasAttribute("hidden")).toBe(true);
        expect(send.disabled).toBe(false);
        expect(input.disabled).toBe(false);

        eventSource.instances[0]!.emit("presence", { type: "presence", presence: "working" });
        expect(presence.getAttribute("data-presence-state")).toBe("working");
        expect(presenceLabel?.textContent).toBe("Agent working");
        expect(hint.hasAttribute("hidden")).toBe(true);
        expect(send.disabled).toBe(true);
        expect(input.disabled).toBe(true);

        // A submit attempt while working is a no-op even if triggered (e.g. programmatically);
        // no optimistic message should appear.
        input.value = "Queued while the agent works";
        composer!.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
        expect(window.document.querySelectorAll("[data-chat-messages] .ve-ip-chat-message--user")).toHaveLength(0);

        eventSource.instances[0]!.emit("presence", { type: "presence", presence: "listening" });
        expect(presence.getAttribute("data-presence-state")).toBe("listening");
        expect(presenceLabel?.textContent).toBe("Agent listening");
        expect(send.disabled).toBe(false);
        expect(input.disabled).toBe(false);

        input.value = "Now that the agent is listening";
        composer!.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
        expect(window.document.querySelectorAll("[data-chat-messages] .ve-ip-chat-message--user")).toHaveLength(1);
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("waiting presence state (no agent connected) is colored via --danger and the hint explains how to connect (P1 fixes)", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);

        // The rendered stylesheet must carry a waiting-state rule - previously absent, leaving
        // the no-agent state an unstyled, easy-to-miss gray identical to the resting label color.
        expect(html).toContain('.ve-ip-chat-presence[data-presence-state="waiting"] { color: var(--danger); }');
        expect(html).toContain('.ve-ip-chat-presence[data-presence-state="waiting"] .ve-ip-chat-presence-dot { background: var(--danger); }');

        window = installReviewClient(html, baseUrl, tracker.fetch);
        await settleClientRequests(tracker, 3);

        const presence = window.document.querySelector("[data-chat-presence]") as HappyHTMLElement;
        const hint = window.document.querySelector("[data-chat-hint]");
        expect(presence.getAttribute("data-presence-state")).toBe("waiting");
        // The teach-copy explains HOW an agent connects, not just that one hasn't yet.
        expect(hint?.textContent).toMatch(/connects|watching/i);
        expect(hint?.textContent).toContain("waits for it");
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("composer bottom-aligns the textarea and send button on a shared baseline (P2 fix 4)", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        expect(html).toContain(".ve-ip-chat-composer {\n  display: flex;\n  align-items: flex-end;");
        // The button no longer needs its own align-self now that the composer bottom-aligns
        // every child; its rule should carry a min-height instead so it doesn't look tiny next
        // to a taller textarea.
        expect(html).not.toContain("align-self: flex-end;\n  background: var(--text);");
        expect(html).toMatch(/\.ve-ip-chat-composer button \{[^}]*min-height: 2\.35rem;/);
      } finally {
        server.stop(true);
      }
    });
  });
});

describe("annotate/explore mode and anchored feedback (client) (AF-1, AF-4)", () => {
  test("annotate mode surfaces a comment affordance for a text selection; submitting persists the anchored feedback (AF-1, AF-4)", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);

        window = installReviewClient(html, baseUrl, tracker.fetch);
        // hydrateChat (1) + hydrateFeedback (1) + hydrateReviewState (2).
        await settleClientRequests(tracker, 4);

        const modeToggle = queryHtml(window.document, "[data-mode-toggle]")!;
        expect(modeToggle.getAttribute("aria-pressed")).toBe("false");
        modeToggle.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));
        expect(modeToggle.getAttribute("aria-pressed")).toBe("true");
        expect(window.document.body.dataset.annotateMode).toBe("annotate");

        const paragraph = queryHtml(window.document, "#summary .ve-ip-body p")!;
        const bodyText = paragraph.textContent!;
        const quote = "Muse interactive pipeline";
        const start = bodyText.indexOf(quote);
        selectTextRange(window, paragraph.firstChild!, start, start + quote.length);
        window.document.dispatchEvent(new window.Event("selectionchange"));

        const affordance = queryHtml(window.document, "[data-feedback-affordance]")!;
        expect(affordance.hasAttribute("hidden")).toBe(false);

        affordance.dispatchEvent(new window.MouseEvent("mousedown", { bubbles: true, cancelable: true }));
        const composer = queryHtml(window.document, "[data-feedback-composer]")!;
        expect(composer.hasAttribute("hidden")).toBe(false);
        expect(composer.querySelector("[data-feedback-quote]")?.textContent).toContain(quote);

        const textarea = composer.querySelector("[data-feedback-input]") as HappyHTMLElement & { value: string };
        textarea.value = "Tighten this line for the agent.";
        composer.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));

        await settleClientRequests(tracker, 5);

        const feedback = await readFeedback(planDir);
        expect(feedback).toHaveLength(1);
        expect(feedback[0]).toMatchObject({
          body: "Tighten this line for the agent.",
          anchor: { blockId: "summary", quote, startOffset: start },
        });

        const rendered = queryHtml(window.document, `[data-feedback-id="${feedback[0]!.id}"]`)!;
        expect(rendered.textContent).toContain("Tighten this line for the agent.");
        expect(rendered.getAttribute("data-anchor-status")).toBe("exact");
        expect(composer.hasAttribute("hidden")).toBe(true);
        expect(affordance.hasAttribute("hidden")).toBe(true);
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("positions the affordance from the selection's viewport rect directly, not double-counting page scroll (AF-1)", async () => {
    // Regression guard for a fixed bug: positionNear used to add window.scrollX/scrollY on top
    // of the already-viewport-relative getBoundingClientRect() coordinates. Since the affordance
    // is position:fixed (already viewport-relative), that double-counted scroll and stranded the
    // button far below the selection whenever the page was scrolled. This asserts the affordance
    // lands near the top of the viewport even with a large scroll offset in effect - it fails
    // under the old `rect.top + window.scrollY` math (which would push style.top down by roughly
    // the scroll offset) and passes under the current rect-only math.
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);

        window = installReviewClient(html, baseUrl, tracker.fetch);
        await settleClientRequests(tracker, 4);

        const modeToggle = queryHtml(window.document, "[data-mode-toggle]")!;
        modeToggle.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));

        window.scrollTo(0, 600);
        expect(window.scrollY).toBe(600);

        const paragraph = queryHtml(window.document, "#summary .ve-ip-body p")!;
        const bodyText = paragraph.textContent!;
        const quote = "Muse interactive pipeline";
        const start = bodyText.indexOf(quote);
        selectTextRange(window, paragraph.firstChild!, start, start + quote.length);
        window.document.dispatchEvent(new window.Event("selectionchange"));

        const affordance = queryHtml(window.document, "[data-feedback-affordance]")!;
        expect(affordance.hasAttribute("hidden")).toBe(false);
        expect(parseFloat(affordance.style.top)).toBeLessThan(100);
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("explore mode suppresses the affordance for a selection, and a normal click still passes through (AF-1)", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);

        window = installReviewClient(html, baseUrl, tracker.fetch);
        await settleClientRequests(tracker, 4);

        expect(window.document.body.dataset.annotateMode).toBe("explore");

        const paragraph = queryHtml(window.document, "#summary .ve-ip-body p")!;
        const bodyText = paragraph.textContent!;
        const quote = "Muse interactive pipeline";
        const start = bodyText.indexOf(quote);
        selectTextRange(window, paragraph.firstChild!, start, start + quote.length);
        window.document.dispatchEvent(new window.Event("selectionchange"));

        expect(window.document.querySelector("[data-feedback-affordance]")).toBeNull();

        // A normal control unrelated to annotate mode still works: our new handlers never
        // intercept it.
        const checklist = window.document.querySelector('[data-checklist-id="schema"]') as HappyHTMLInputElement;
        checklist.checked = true;
        checklist.dispatchEvent(new window.Event("change", { bubbles: true }));
        await settleClientRequests(tracker, 7);
        expect((await readReviewState(planDir)).checklist.schema).toBe(true);
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("Cmd/Ctrl+I toggles annotate mode even while focus is inside a text field", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);

        window = installReviewClient(html, baseUrl, tracker.fetch);
        await settleClientRequests(tracker, 4);

        const modeToggle = queryHtml(window.document, "[data-mode-toggle]")!;
        expect(modeToggle.getAttribute("aria-pressed")).toBe("false");

        const chatInput = queryHtml(window.document, "[data-chat-input]")!;
        chatInput.dispatchEvent(new window.KeyboardEvent("keydown", { key: "i", metaKey: true, bubbles: true, cancelable: true }));
        expect(modeToggle.getAttribute("aria-pressed")).toBe("true");

        chatInput.dispatchEvent(new window.KeyboardEvent("keydown", { key: "I", ctrlKey: true, bubbles: true, cancelable: true }));
        expect(modeToggle.getAttribute("aria-pressed")).toBe("false");
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("a drifted (moved/orphaned) feedback item still renders, visually downgraded", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      await addFeedback(planDir, {
        body: "This used to point at the intro sentence.",
        anchor: { blockId: "summary", quote: "no longer present anywhere", startOffset: 0 },
      });
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);

        window = installReviewClient(html, baseUrl, tracker.fetch);
        await settleClientRequests(tracker, 4);

        const item = queryHtml(window.document, "[data-feedback-list] .ve-ip-feedback-item")!;
        expect(item).not.toBeNull();
        expect(item.getAttribute("data-anchor-status")).toBe("orphaned");
        expect(item.textContent).toContain("This used to point at the intro sentence.");
        expect(item.querySelector(".ve-ip-feedback-tag")?.textContent).toBe("Unanchored");
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("a feedback item whose quote resurfaced far from its recorded offset renders as moved, visually downgraded", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      await addFeedback(planDir, {
        body: "This quote is still there, just relocated.",
        anchor: { blockId: "summary", quote: "Muse interactive pipeline", startOffset: 500 },
      });
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);

        window = installReviewClient(html, baseUrl, tracker.fetch);
        await settleClientRequests(tracker, 4);

        const item = queryHtml(window.document, "[data-feedback-list] .ve-ip-feedback-item")!;
        expect(item).not.toBeNull();
        expect(item.getAttribute("data-anchor-status")).toBe("moved");
        expect(item.textContent).toContain("This quote is still there, just relocated.");
        expect(item.querySelector(".ve-ip-feedback-tag")?.textContent).toBe("Moved");
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });
});

function hoverElement(window: Window, target: HappyElement): void {
  target.dispatchEvent(new window.PointerEvent("pointerover", { bubbles: true, cancelable: true }));
}

describe("hover-to-select element annotation (client) (AF-1)", () => {
  test("annotate mode: hovering a block's paragraph outlines it, shows the affordance, and submitting persists the whole-element anchor", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);

        window = installReviewClient(html, baseUrl, tracker.fetch);
        await settleClientRequests(tracker, 4);

        const modeToggle = queryHtml(window.document, "[data-mode-toggle]")!;
        modeToggle.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));

        const paragraph = queryHtml(window.document, "#summary .ve-ip-body p")!;
        const fullText = paragraph.textContent!;
        hoverElement(window, paragraph);

        expect(paragraph.classList.contains("ve-ip-annotate-hover-target")).toBe(true);
        const affordance = queryHtml(window.document, "[data-feedback-affordance]")!;
        expect(affordance.hasAttribute("hidden")).toBe(false);

        affordance.dispatchEvent(new window.MouseEvent("mousedown", { bubbles: true, cancelable: true }));
        const composer = queryHtml(window.document, "[data-feedback-composer]")!;
        expect(composer.hasAttribute("hidden")).toBe(false);
        expect(composer.querySelector("[data-feedback-quote]")?.textContent).toContain(fullText);

        const textarea = composer.querySelector("[data-feedback-input]") as HappyHTMLElement & { value: string };
        textarea.value = "Tighten this whole paragraph.";
        composer.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));

        await settleClientRequests(tracker, 5);

        const feedback = await readFeedback(planDir);
        expect(feedback).toHaveLength(1);
        expect(feedback[0]).toMatchObject({
          body: "Tighten this whole paragraph.",
          anchor: { blockId: "summary", quote: fullText, startOffset: 0 },
        });
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("annotate mode: hovering a block's title (h2) outlines it, shows the affordance, and submitting persists the title-quote anchor (AF-1)", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);

        window = installReviewClient(html, baseUrl, tracker.fetch);
        await settleClientRequests(tracker, 4);

        const modeToggle = queryHtml(window.document, "[data-mode-toggle]")!;
        modeToggle.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));

        const title = queryHtml(window.document, "#decisions h2")!;
        hoverElement(window, title);

        expect(title.classList.contains("ve-ip-annotate-hover-target")).toBe(true);
        const affordance = queryHtml(window.document, "[data-feedback-affordance]")!;
        expect(affordance.hasAttribute("hidden")).toBe(false);

        affordance.dispatchEvent(new window.MouseEvent("mousedown", { bubbles: true, cancelable: true }));
        const composer = queryHtml(window.document, "[data-feedback-composer]")!;
        expect(composer.hasAttribute("hidden")).toBe(false);
        expect(composer.querySelector("[data-feedback-quote]")?.textContent).toContain("Decisions");

        const textarea = composer.querySelector("[data-feedback-input]") as HappyHTMLElement & { value: string };
        textarea.value = "Rename this section.";
        composer.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));

        await settleClientRequests(tracker, 5);

        const feedback = await readFeedback(planDir);
        expect(feedback).toHaveLength(1);
        expect(feedback[0]).toMatchObject({
          body: "Rename this section.",
          anchor: { blockId: "decisions", quote: "Decisions" },
        });
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("annotate mode: hovering a non-hoverable element inside a block falls back to outlining the whole block, and submitting persists the block's title as the anchor quote (whole-block fallback)", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);

        window = installReviewClient(html, baseUrl, tracker.fetch);
        await settleClientRequests(tracker, 4);

        const modeToggle = queryHtml(window.document, "[data-mode-toggle]")!;
        modeToggle.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));

        // The PlanSummary status pill is a <span> that sits directly inside the block's body
        // wrapper - not a heading, paragraph, list item, or any other fine HOVERABLE_SELECTOR
        // match - so it exercises the whole-block fallback rather than a fine-element match.
        const pill = queryHtml(window.document, "#summary .ve-ip-pill")!;
        const blockSection = queryHtml(window.document, "#summary")!;
        hoverElement(window, pill);

        expect(pill.classList.contains("ve-ip-annotate-hover-target")).toBe(false);
        expect(blockSection.classList.contains("ve-ip-annotate-hover-target")).toBe(true);
        const affordance = queryHtml(window.document, "[data-feedback-affordance]")!;
        expect(affordance.hasAttribute("hidden")).toBe(false);

        affordance.dispatchEvent(new window.MouseEvent("mousedown", { bubbles: true, cancelable: true }));
        const composer = queryHtml(window.document, "[data-feedback-composer]")!;
        expect(composer.hasAttribute("hidden")).toBe(false);
        expect(composer.querySelector("[data-feedback-quote]")?.textContent).toContain("Minimal Interactive Plan");

        const textarea = composer.querySelector("[data-feedback-input]") as HappyHTMLElement & { value: string };
        textarea.value = "Needs a stronger status callout.";
        composer.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));

        await settleClientRequests(tracker, 5);

        const feedback = await readFeedback(planDir);
        expect(feedback).toHaveLength(1);
        expect(feedback[0]).toMatchObject({
          body: "Needs a stronger status callout.",
          anchor: { blockId: "summary", quote: "Minimal Interactive Plan", startOffset: 0 },
        });
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("explore mode: hovering the same element shows no affordance", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);

        window = installReviewClient(html, baseUrl, tracker.fetch);
        await settleClientRequests(tracker, 4);

        expect(window.document.body.dataset.annotateMode).toBe("explore");

        const paragraph = queryHtml(window.document, "#summary .ve-ip-body p")!;
        hoverElement(window, paragraph);

        expect(paragraph.classList.contains("ve-ip-annotate-hover-target")).toBe(false);
        expect(window.document.querySelector("[data-feedback-affordance]")).toBeNull();
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("an active text selection takes precedence over a hover on a different element", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);

        window = installReviewClient(html, baseUrl, tracker.fetch);
        await settleClientRequests(tracker, 4);

        const modeToggle = queryHtml(window.document, "[data-mode-toggle]")!;
        modeToggle.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));

        const paragraph = queryHtml(window.document, "#summary .ve-ip-body p")!;
        const bodyText = paragraph.textContent!;
        const selectedQuote = "Muse interactive pipeline";
        const start = bodyText.indexOf(selectedQuote);
        selectTextRange(window, paragraph.firstChild!, start, start + selectedQuote.length);
        window.document.dispatchEvent(new window.Event("selectionchange"));

        // Hover a different qualifying element (the decisions block's title) while the
        // selection is still active; the selection-based affordance must not be overridden.
        const decisionsHeading = queryHtml(window.document, "#decisions h2")!;
        hoverElement(window, decisionsHeading);

        expect(decisionsHeading.classList.contains("ve-ip-annotate-hover-target")).toBe(false);
        const affordance = queryHtml(window.document, "[data-feedback-affordance]")!;
        expect(affordance.hasAttribute("hidden")).toBe(false);

        affordance.dispatchEvent(new window.MouseEvent("mousedown", { bubbles: true, cancelable: true }));
        const composer = queryHtml(window.document, "[data-feedback-composer]")!;
        expect(composer.querySelector("[data-feedback-quote]")?.textContent).toContain(selectedQuote);
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("leaving a hovered element for a non-qualifying target removes the outline and hides the affordance", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);

        window = installReviewClient(html, baseUrl, tracker.fetch);
        await settleClientRequests(tracker, 4);

        const modeToggle = queryHtml(window.document, "[data-mode-toggle]")!;
        modeToggle.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));

        const paragraph = queryHtml(window.document, "#summary .ve-ip-body p")!;
        hoverElement(window, paragraph);
        expect(paragraph.classList.contains("ve-ip-annotate-hover-target")).toBe(true);

        const nav = queryHtml(window.document, ".ve-ip-nav")!;
        hoverElement(window, nav);

        expect(paragraph.classList.contains("ve-ip-annotate-hover-target")).toBe(false);
        expect(queryHtml(window.document, "[data-feedback-affordance]")!.hasAttribute("hidden")).toBe(true);
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });
});

describe("annotate target lock (client) (U-annotate-lock)", () => {
  test("clicking a hovered qualifying target locks it: a later hover on a different element neither moves the outline nor changes the pending anchor, and submitting persists the locked target", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);

        window = installReviewClient(html, baseUrl, tracker.fetch);
        await settleClientRequests(tracker, 4);

        const modeToggle = queryHtml(window.document, "[data-mode-toggle]")!;
        modeToggle.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));

        const paragraph = queryHtml(window.document, "#summary .ve-ip-body p")!;
        const fullText = paragraph.textContent!;
        hoverElement(window, paragraph);
        expect(paragraph.classList.contains("ve-ip-annotate-hover-target")).toBe(true);

        // Click the currently-outlined target to lock onto it; this opens the composer directly,
        // the same way clicking the affordance does.
        paragraph.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));
        const composer = queryHtml(window.document, "[data-feedback-composer]")!;
        expect(composer.hasAttribute("hidden")).toBe(false);
        expect(composer.querySelector("[data-feedback-quote]")?.textContent).toContain(fullText);

        // Moving the pointer toward a different qualifying element (the decisions title) must
        // not steal the lock: the paragraph stays outlined and the title never does.
        const title = queryHtml(window.document, "#decisions h2")!;
        hoverElement(window, title);

        expect(paragraph.classList.contains("ve-ip-annotate-hover-target")).toBe(true);
        expect(title.classList.contains("ve-ip-annotate-hover-target")).toBe(false);
        expect(composer.querySelector("[data-feedback-quote]")?.textContent).toContain(fullText);

        const textarea = composer.querySelector("[data-feedback-input]") as HappyHTMLElement & { value: string };
        textarea.value = "Comment on the locked paragraph.";
        composer.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));

        await settleClientRequests(tracker, 5);

        const feedback = await readFeedback(planDir);
        expect(feedback).toHaveLength(1);
        expect(feedback[0]).toMatchObject({
          body: "Comment on the locked paragraph.",
          anchor: { blockId: "summary", quote: fullText },
        });
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("submitting a locked annotation unlocks: hovering afterward outlines a fresh element again", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);

        window = installReviewClient(html, baseUrl, tracker.fetch);
        await settleClientRequests(tracker, 4);

        const modeToggle = queryHtml(window.document, "[data-mode-toggle]")!;
        modeToggle.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));

        const paragraph = queryHtml(window.document, "#summary .ve-ip-body p")!;
        hoverElement(window, paragraph);
        paragraph.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));
        const composer = queryHtml(window.document, "[data-feedback-composer]")!;
        expect(composer.hasAttribute("hidden")).toBe(false);

        const textarea = composer.querySelector("[data-feedback-input]") as HappyHTMLElement & { value: string };
        textarea.value = "Done with this one.";
        composer.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
        await settleClientRequests(tracker, 5);

        expect(composer.hasAttribute("hidden")).toBe(true);
        expect(paragraph.classList.contains("ve-ip-annotate-hover-target")).toBe(false);

        const title = queryHtml(window.document, "#decisions h2")!;
        hoverElement(window, title);
        expect(title.classList.contains("ve-ip-annotate-hover-target")).toBe(true);
        expect(queryHtml(window.document, "[data-feedback-affordance]")!.hasAttribute("hidden")).toBe(false);
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("Escape cancels a locked composer and clears the lock: hovering afterward works again", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);

        window = installReviewClient(html, baseUrl, tracker.fetch);
        await settleClientRequests(tracker, 4);

        const modeToggle = queryHtml(window.document, "[data-mode-toggle]")!;
        modeToggle.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));

        const paragraph = queryHtml(window.document, "#summary .ve-ip-body p")!;
        hoverElement(window, paragraph);
        paragraph.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));
        const composer = queryHtml(window.document, "[data-feedback-composer]")!;
        expect(composer.hasAttribute("hidden")).toBe(false);

        window.document.dispatchEvent(new window.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));

        expect(composer.hasAttribute("hidden")).toBe(true);
        expect(paragraph.classList.contains("ve-ip-annotate-hover-target")).toBe(false);

        const title = queryHtml(window.document, "#decisions h2")!;
        hoverElement(window, title);
        expect(title.classList.contains("ve-ip-annotate-hover-target")).toBe(true);
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("clicking a Mermaid sketch toggle in annotate mode still toggles sketch mode instead of locking an annotation (native-control exclusion)", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);

        window = installReviewClient(html, baseUrl, tracker.fetch);
        await settleClientRequests(tracker, 4);

        const modeToggle = queryHtml(window.document, "[data-mode-toggle]")!;
        modeToggle.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));

        const sketchToggle = queryHtml(window.document, '[data-diagram-id="flow"] [data-sketch-toggle]')!;
        sketchToggle.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));

        expect(sketchToggle.getAttribute("aria-pressed")).toBe("true");
        expect(queryHtml(window.document, '[data-diagram-id="flow"] .ve-ip-sketch-overlay')).not.toBeNull();
        expect(queryHtml(window.document, "[data-feedback-composer]")).toBeNull();
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });
});

describe("captureElementAnchor (client) (AF-1)", () => {
  function captureElementAnchorFor(window: Window, el: HappyElement): CapturedAnchor | null {
    return (window as unknown as { __museAnchoring: { captureElementAnchor(el: HappyElement): CapturedAnchor | null } })
      .__museAnchoring.captureElementAnchor(el);
  }

  test("returns blockId, normalized quote, and startOffset for an element inside a block", () => {
    const block = renderBlock(
      { id: "summary", type: "Callout", props: {}, body: "Hello world, this plan needs a nudge." },
      { staticMode: false },
    );
    const window = installAnchoringScript(block);
    const paragraph = queryHtml(window.document, "#summary .ve-ip-body p")!;

    expect(captureElementAnchorFor(window, paragraph)).toEqual({
      blockId: "summary",
      quote: "Hello world, this plan needs a nudge.",
      startOffset: 0,
    });
  });

  test("collapses internal whitespace in the captured quote", () => {
    const block = renderBlock(
      { id: "summary", type: "Callout", props: {}, body: "Multiple   spaces\nand a newline right here." },
      { staticMode: false },
    );
    const window = installAnchoringScript(block);
    const paragraph = queryHtml(window.document, "#summary .ve-ip-body p")!;

    expect(captureElementAnchorFor(window, paragraph)!.quote).toBe("Multiple spaces and a newline right here.");
  });

  test("returns null for an element outside any block", () => {
    const window = installAnchoringScript('<p id="outside">Not inside a block.</p>');
    const paragraph = queryHtml(window.document, "#outside")!;

    expect(captureElementAnchorFor(window, paragraph)).toBeNull();
  });

  test("returns null for an element with no text", () => {
    const block = renderBlock({ id: "summary", type: "Callout", props: {}, body: "Some content." }, { staticMode: false });
    const window = installAnchoringScript(block);
    const emptyLabel = queryHtml(window.document, "#summary .ve-ip-label")!;
    emptyLabel.textContent = "";

    expect(captureElementAnchorFor(window, emptyLabel)).toBeNull();
  });

  test("returns the block's title as the quote when given the whole block section (whole-block fallback), not the section's full text", () => {
    const block = renderBlock(
      {
        id: "dashboard",
        type: "StatusDashboard",
        props: { title: "Ship Readiness" },
        body: "Tests | 92% | good\nCoverage | 81% | warn",
      },
      { staticMode: false },
    );
    const window = installAnchoringScript(block);
    const section = queryHtml(window.document, "#dashboard")!;

    expect(captureElementAnchorFor(window, section)).toEqual({
      blockId: "dashboard",
      quote: "Ship Readiness",
      startOffset: 0,
    });
    // Not the giant full-section text (every KPI row concatenated together).
    expect(section.textContent).not.toBe("Ship Readiness");
    expect(section.textContent!.length).toBeGreaterThan("Ship Readiness".length);
  });

  test("falls back to the block's type label when the title heading is missing from the section", () => {
    const block = renderBlock({ id: "summary", type: "Callout", props: {}, body: "Some content." }, { staticMode: false });
    const window = installAnchoringScript(block);
    const section = queryHtml(window.document, "#summary")!;
    section.querySelector("h2")?.remove();

    expect(captureElementAnchorFor(window, section)).toEqual({
      blockId: "summary",
      quote: "Callout",
      startOffset: 0,
    });
  });
});

describe("Mermaid sketch-over (client) (U12)", () => {
  test("entering sketch on a diagram in annotate mode and submitting posts a whiteboard-sketch feedback item identifying the diagram and intent (WB-1)", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);

        window = installReviewClient(html, baseUrl, tracker.fetch);
        // hydrateChat (1) + hydrateFeedback (1) + hydrateReviewState (2).
        await settleClientRequests(tracker, 4);

        const modeToggle = queryHtml(window.document, "[data-mode-toggle]")!;
        modeToggle.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));
        expect(window.document.body.dataset.annotateMode).toBe("annotate");

        const sketchToggle = queryHtml(window.document, '[data-diagram-id="flow"] [data-sketch-toggle]')!;
        expect(sketchToggle).not.toBeNull();
        expect(sketchToggle.hasAttribute("hidden")).toBe(false);
        sketchToggle.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));
        expect(sketchToggle.getAttribute("aria-pressed")).toBe("true");
        expect(queryHtml(window.document, '[data-diagram-id="flow"] .ve-ip-sketch-overlay')).not.toBeNull();

        const composer = queryHtml(window.document, '[data-diagram-id="flow"] [data-sketch-composer]')!;
        expect(composer).not.toBeNull();
        const textarea = composer.querySelector("[data-sketch-input]") as HappyHTMLElement & { value: string };
        textarea.value = "Make the auth box branch to the cache.";
        composer.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));

        await settleClientRequests(tracker, 5);

        const feedback = await readFeedback(planDir);
        expect(feedback).toHaveLength(1);
        expect(feedback[0]!.anchor).toBeUndefined();
        expect(feedback[0]!.body).toContain("Whiteboard sketch on diagram #0");
        expect(feedback[0]!.body).toContain("(block flow)");
        expect(feedback[0]!.body).toContain("Make the auth box branch to the cache.");
        expect(feedback[0]!.body).toMatch(/sketch snapshot/i);

        // The overlay/composer tear down once the sketch is delivered.
        expect(queryHtml(window.document, '[data-diagram-id="flow"] .ve-ip-sketch-overlay')).toBeNull();
        expect(queryHtml(window.document, '[data-diagram-id="flow"] [data-sketch-composer]')).toBeNull();
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("explore mode: the draw layer is inactive and pointer events on the diagram pass through untouched", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);

        window = installReviewClient(html, baseUrl, tracker.fetch);
        await settleClientRequests(tracker, 4);

        expect(window.document.body.dataset.annotateMode).toBe("explore");
        const sketchToggle = queryHtml(window.document, '[data-diagram-id="flow"] [data-sketch-toggle]')!;
        expect(sketchToggle).not.toBeNull();
        expect(sketchToggle.hasAttribute("hidden")).toBe(true);

        const viewport = queryHtml(window.document, '[data-diagram-id="flow"] .mermaid-viewport')!;
        viewport.dispatchEvent(new window.PointerEvent("pointerdown", { pointerId: 1, clientX: 5, clientY: 5, bubbles: true, cancelable: true }));
        viewport.dispatchEvent(new window.PointerEvent("pointermove", { pointerId: 1, clientX: 10, clientY: 10, bubbles: true, cancelable: true }));
        viewport.dispatchEvent(new window.PointerEvent("pointerup", { pointerId: 1, bubbles: true }));
        expect(window.document.querySelector('[data-diagram-id="flow"] .ve-ip-sketch-overlay')).toBeNull();

        // A normal control unrelated to sketch mode still works: nothing in explore mode
        // intercepts it.
        const checklist = window.document.querySelector('[data-checklist-id="schema"]') as HappyHTMLInputElement;
        checklist.checked = true;
        checklist.dispatchEvent(new window.Event("change", { bubbles: true }));
        await settleClientRequests(tracker, 7);
        expect((await readReviewState(planDir)).checklist.schema).toBe(true);
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("toggling annotate to explore cleanly removes an active sketch overlay and composer", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);

        window = installReviewClient(html, baseUrl, tracker.fetch);
        await settleClientRequests(tracker, 4);

        const modeToggle = queryHtml(window.document, "[data-mode-toggle]")!;
        modeToggle.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));

        const sketchToggle = queryHtml(window.document, '[data-diagram-id="flow"] [data-sketch-toggle]')!;
        sketchToggle.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));
        expect(window.document.querySelector('[data-diagram-id="flow"] .ve-ip-sketch-overlay')).not.toBeNull();
        expect(window.document.querySelector('[data-diagram-id="flow"] [data-sketch-composer]')).not.toBeNull();

        modeToggle.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));
        expect(window.document.body.dataset.annotateMode).toBe("explore");
        expect(window.document.querySelector('[data-diagram-id="flow"] .ve-ip-sketch-overlay')).toBeNull();
        expect(window.document.querySelector('[data-diagram-id="flow"] [data-sketch-composer]')).toBeNull();
        expect(sketchToggle.hasAttribute("hidden")).toBe(true);
        expect(sketchToggle.getAttribute("aria-pressed")).toBe("false");
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("a zoom/pan transform change on the diagram's canvas exits sketch mode cleanly (alignment safety)", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);

        window = installReviewClient(html, baseUrl, tracker.fetch);
        await settleClientRequests(tracker, 4);

        const modeToggle = queryHtml(window.document, "[data-mode-toggle]")!;
        modeToggle.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));

        const sketchToggle = queryHtml(window.document, '[data-diagram-id="flow"] [data-sketch-toggle]')!;
        sketchToggle.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));
        expect(window.document.querySelector('[data-diagram-id="flow"] .ve-ip-sketch-overlay')).not.toBeNull();
        expect(sketchToggle.getAttribute("aria-pressed")).toBe("true");

        // Simulate what the base script's zoom/pan/reset does: it is the only code that ever
        // writes .mermaid-canvas's transform. The sketch feature observes that same attribute
        // (decoupled from the base script's own closures - see client.ts) so this directly
        // exercises the alignment-safety mechanism without needing the base script loaded too.
        const canvas = queryHtml(window.document, '[data-diagram-id="flow"] .mermaid-canvas') as (HappyHTMLElement & { style: { transform: string } });
        canvas.style.transform = "translate(40px, 0px) scale(1.1)";

        // MutationObserver callbacks fire as a microtask, not synchronously.
        await Promise.resolve();
        await Promise.resolve();

        expect(window.document.querySelector('[data-diagram-id="flow"] .ve-ip-sketch-overlay')).toBeNull();
        expect(window.document.querySelector('[data-diagram-id="flow"] [data-sketch-composer]')).toBeNull();
        expect(sketchToggle.getAttribute("aria-pressed")).toBe("false");
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("diagram identity resolves correctly with two diagrams: a sketch entered on the second targets index 1", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const planPath = join(planDir, "plan.mdx");
      const original = await readFile(planPath, "utf8");
      await writeFile(
        planPath,
        `${original}\n<ArchitectureDiagram id="flow2" title="Second flow">\nflowchart TD\n  X --> Y\n</ArchitectureDiagram>\n`,
      );

      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);

        window = installReviewClient(html, baseUrl, tracker.fetch);
        await settleClientRequests(tracker, 4);

        const modeToggle = queryHtml(window.document, "[data-mode-toggle]")!;
        modeToggle.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));

        const wraps = Array.from(window.document.querySelectorAll(".mermaid-wrap")) as HappyHTMLElement[];
        expect(wraps).toHaveLength(2);
        expect(wraps[1]!.getAttribute("data-diagram-id")).toBe("flow2");
        const secondToggle = wraps[1]!.querySelector("[data-sketch-toggle]") as HappyHTMLElement;
        secondToggle.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));

        const composer = wraps[1]!.querySelector("[data-sketch-composer]") as HappyHTMLElement;
        const textarea = composer.querySelector("[data-sketch-input]") as HappyHTMLElement & { value: string };
        textarea.value = "Split this node in two.";
        composer.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));

        await settleClientRequests(tracker, 5);

        const feedback = await readFeedback(planDir);
        expect(feedback).toHaveLength(1);
        expect(feedback[0]!.body).toContain("diagram #1");
        expect(feedback[0]!.body).toContain("(block flow2)");
        expect(feedback[0]!.body).not.toContain("diagram #0");
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("sketch setup does not throw when the canvas 2d context is unavailable, and drawing/submitting still no-ops safely", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);

        window = installReviewClient(html, baseUrl, tracker.fetch);
        await settleClientRequests(tracker, 4);

        const modeToggle = queryHtml(window.document, "[data-mode-toggle]")!;
        modeToggle.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));

        const activeWindow = window;
        const sketchToggle = queryHtml(activeWindow.document, '[data-diagram-id="flow"] [data-sketch-toggle]')!;
        // happy-dom has no registered canvas adapter, so getContext("2d") returns null here -
        // exactly the "canvas 2d unavailable" condition this test is proving is handled safely.
        expect(() => sketchToggle.dispatchEvent(new activeWindow.MouseEvent("click", { bubbles: true, cancelable: true }))).not.toThrow();

        const overlay = queryHtml(activeWindow.document, '[data-diagram-id="flow"] .ve-ip-sketch-overlay')!;
        expect(overlay).not.toBeNull();
        expect(() => {
          overlay.dispatchEvent(new activeWindow.PointerEvent("pointerdown", { pointerId: 1, clientX: 3, clientY: 4, bubbles: true, cancelable: true }));
          overlay.dispatchEvent(new activeWindow.PointerEvent("pointermove", { pointerId: 1, clientX: 8, clientY: 9, bubbles: true, cancelable: true }));
          overlay.dispatchEvent(new activeWindow.PointerEvent("pointerup", { pointerId: 1, bubbles: true }));
        }).not.toThrow();

        const composer = queryHtml(window.document, '[data-diagram-id="flow"] [data-sketch-composer]')!;
        const textarea = composer.querySelector("[data-sketch-input]") as HappyHTMLElement & { value: string };
        textarea.value = "Note only, no drawable canvas here.";
        composer.dispatchEvent(new window.Event("submit", { bubbles: true, cancelable: true }));
        await settleClientRequests(tracker, 5);

        const feedback = await readFeedback(planDir);
        expect(feedback).toHaveLength(1);
        expect(feedback[0]!.body).toContain("Note only, no drawable canvas here.");
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });
});

describe("copy-everything-as-a-prompt (client) (U8)", () => {
  test("copies a readable prompt combining open anchored feedback and the chat transcript (EH-1)", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      await addFeedback(planDir, {
        body: "Tighten this decision rationale.",
        anchor: { blockId: "decisions", quote: "Use local MDX", startOffset: 0 },
      });
      await appendChatMessage(planDir, { role: "user", body: "Why local MDX over React?" });
      await appendChatMessage(planDir, { role: "agent", body: "Keeps the pipeline dependency-free." });

      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);

        window = installReviewClient(html, baseUrl, tracker.fetch);
        // hydrateChat (1) + hydrateFeedback (1) + hydrateReviewState (2).
        await settleClientRequests(tracker, 4);

        const copyButton = queryHtml(window.document, "[data-copy-prompt]")!;
        copyButton.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));
        // composeAgentPrompt issues 2 more fetches at click time: GET /api/feedback, GET /api/chat.
        await settleClientRequests(tracker, 6);

        const copied = await window.navigator.clipboard.readText();
        expect(copied).toContain("Review feedback for Minimal Interactive Plan: apply the following changes.");
        expect(copied).toContain("### Decisions");
        expect(copied).toContain("> Use local MDX");
        expect(copied).toContain("Tighten this decision rationale.");
        expect(copied).toContain("**You:** Why local MDX over React?");
        expect(copied).toContain("**Agent:** Keeps the pipeline dependency-free.");
        expect(copyButton.textContent).toBe("Copied");
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("the control is surfaced near the no-agent hint while presence is waiting, and stays available once an agent connects", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);
        const eventSource = trackedFakeEventSourceCtor();

        window = installReviewClient(html, baseUrl, tracker.fetch, () => null, { eventSourceCtor: eventSource.ctor });
        await settleClientRequests(tracker, 4);

        const chromeButton = queryHtml(window.document, "[data-copy-prompt]")!;
        const hintButton = queryHtml(window.document, "[data-copy-prompt-hint]")!;
        expect(eventSource.instances).toHaveLength(1);

        // Default presence is "waiting" until the first SSE frame: the emphasized control near
        // the no-agent hint is surfaced, and the always-available chrome control is too.
        expect(hintButton.hasAttribute("hidden")).toBe(false);
        expect(chromeButton.hasAttribute("hidden")).toBe(false);

        eventSource.instances[0]!.emit("presence", { type: "presence", presence: "listening" });
        expect(hintButton.hasAttribute("hidden")).toBe(true);
        expect(chromeButton.hasAttribute("hidden")).toBe(false);

        eventSource.instances[0]!.emit("presence", { type: "presence", presence: "waiting" });
        expect(hintButton.hasAttribute("hidden")).toBe(false);
        expect(chromeButton.hasAttribute("hidden")).toBe(false);
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("produces a minimal, non-crashing prompt when there is no feedback or chat history", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);

        window = installReviewClient(html, baseUrl, tracker.fetch);
        await settleClientRequests(tracker, 4);

        const copyButton = queryHtml(window.document, "[data-copy-prompt]")!;
        copyButton.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));
        await settleClientRequests(tracker, 6);

        const copied = await window.navigator.clipboard.readText();
        expect(copied).toContain("Review feedback for Minimal Interactive Plan: apply the following changes.");
        expect(copied).toContain("No open feedback or chat messages yet.");
        expect(copyButton.textContent).toBe("Copied");
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("falls back to a hidden textarea + execCommand when navigator.clipboard is unavailable", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      await addFeedback(planDir, {
        body: "Use the fallback path here.",
        anchor: { blockId: "decisions", quote: "Use local MDX", startOffset: 0 },
      });
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);

        window = installReviewClient(html, baseUrl, tracker.fetch, () => null, { navigatorOverride: {} });
        await settleClientRequests(tracker, 4);

        let executedCommand: string | undefined;
        let copiedValue: string | undefined;
        (window.document as unknown as { execCommand: (command: string) => boolean }).execCommand = (command) => {
          executedCommand = command;
          copiedValue = (window!.document.querySelector("textarea[readonly]") as (HappyHTMLElement & { value?: string }) | null)?.value;
          return true;
        };

        const copyButton = queryHtml(window.document, "[data-copy-prompt]")!;
        copyButton.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));
        await settleClientRequests(tracker, 6);

        expect(executedCommand).toBe("copy");
        expect(copiedValue).toContain("Use the fallback path here.");
        expect(copyButton.textContent).toBe("Copied");
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("the hint control's confirmation swaps icon + label to a checkmark and reverts after a short delay (P2 fix 3)", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);

        window = installReviewClient(html, baseUrl, tracker.fetch);
        await settleClientRequests(tracker, 4);

        const hintButton = queryHtml(window.document, "[data-copy-prompt-hint]")!;
        const hintIcon = queryHtml(window.document, "[data-copy-prompt-hint-icon]")!;
        const hintLabel = queryHtml(window.document, "[data-copy-prompt-hint-label]")!;
        expect(hintIcon.querySelector("svg")).not.toBeNull();
        expect(hintLabel.textContent).toBe("Copy as a prompt for a manual agent");

        hintButton.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));
        await settleClientRequests(tracker, 6);

        const copied = await window.navigator.clipboard.readText();
        expect(copied).toContain("Review feedback for Minimal Interactive Plan: apply the following changes.");
        // Calm confirmation: label + icon swap to a checkmark, and the trigger stays a single
        // stable button (no separate "copied" element grafted on) so its accessible action never
        // splits in two.
        expect(hintLabel.textContent).toBe("Copied");
        expect(hintIcon.innerHTML).toContain("polyline");

        await new Promise((resolve) => setTimeout(resolve, 1700));
        expect(hintLabel.textContent).toBe("Copy as a prompt for a manual agent");
        expect(hintIcon.innerHTML).not.toContain("polyline");
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });
});

function rect(partial: { left: number; top: number; width: number; height: number }): Rect {
  return {
    top: partial.top,
    left: partial.left,
    width: partial.width,
    height: partial.height,
    right: partial.left + partial.width,
    bottom: partial.top + partial.height,
  };
}

describe("layout-audit heuristics (pure) (U9)", () => {
  test("a synthetic clipped required control is classified as a severe failure; an intentional ellipsis case is not (GP-1)", () => {
    const clipped: ControlCandidate = {
      selector: "button.submit",
      rect: rect({ left: 40, top: 40, width: 30, height: 20 }),
      ancestorClips: true,
      ancestorClipAxis: "x",
      ancestorClipPx: 26,
      intentional: false,
    };
    expect(classifyClippedControl(clipped)).toMatchObject({
      kind: "clipped-control",
      selector: "button.submit",
      axis: "x",
      overflowPx: 26,
      severity: "error",
    });

    const ellipsisIntentional: ControlCandidate = { ...clipped, intentional: true };
    expect(classifyClippedControl(ellipsisIntentional)).toBeNull();
  });

  test("a control pushed materially past the left edge is a severe failure; a small subpixel offset is not", () => {
    const pushedOff: ControlCandidate = {
      selector: "a.skip-link",
      rect: rect({ left: -120, top: 10, width: 80, height: 20 }),
      ancestorClips: false,
      intentional: false,
    };
    expect(classifyClippedControl(pushedOff)).toMatchObject({ kind: "clipped-control", axis: "x", overflowPx: 40 });

    const subtle: ControlCandidate = {
      selector: "a.skip-link",
      rect: rect({ left: -3, top: 10, width: 80, height: 20 }),
      ancestorClips: false,
      intentional: false,
    };
    expect(classifyClippedControl(subtle)).toBeNull();
  });

  test("text escaping materially past the left edge is a severe failure; a visually-hidden accessibility node is not", () => {
    const escaped: TextCandidate = {
      selector: "p in intro",
      rect: rect({ left: -60, top: 10, width: 200, height: 20 }),
      intentional: false,
    };
    expect(classifyEscapedText(escaped)).toMatchObject({ kind: "text-off-viewport", axis: "x", overflowPx: 60 });

    const visuallyHidden: TextCandidate = {
      selector: "span.sr-only",
      rect: rect({ left: -9999, top: 0, width: 1, height: 1 }),
      intentional: true,
    };
    expect(classifyEscapedText(visuallyHidden)).toBeNull();
  });

  test("material page horizontal overflow correlated with an escaping element is a severe failure; pure scrollWidth drift is not", () => {
    const viewport = { width: 1000, height: 800 };
    const escapingControl: ControlCandidate = {
      selector: "button.wide",
      rect: rect({ left: 950, top: 10, width: 120, height: 20 }),
      ancestorClips: false,
      intentional: false,
    };
    const sample: LayoutAuditSample = {
      viewport,
      scrollWidth: 1090,
      controls: [escapingControl],
      texts: [],
      occlusions: [],
    };
    expect(classifyHorizontalOverflow(sample)).toMatchObject({ kind: "horizontal-overflow", axis: "x", overflowPx: 90 });

    const driftOnly: LayoutAuditSample = {
      ...sample,
      controls: [{ ...escapingControl, rect: rect({ left: 10, top: 10, width: 50, height: 20 }) }],
    };
    expect(classifyHorizontalOverflow(driftOnly)).toBeNull();
  });

  test("near-total occlusion of text by an opaque sibling is a severe failure; partial overlap is not", () => {
    const textRect = rect({ left: 10, top: 10, width: 100, height: 20 });
    const covering = classifyOcclusion({
      selector: "p in intro",
      textRect,
      siblingRect: rect({ left: 8, top: 8, width: 104, height: 24 }),
      siblingOpaque: true,
      intentional: false,
    });
    expect(covering).toMatchObject({ kind: "text-occluded", axis: "y" });

    const partial = classifyOcclusion({
      selector: "p in intro",
      textRect,
      siblingRect: rect({ left: 90, top: 10, width: 100, height: 20 }),
      siblingOpaque: true,
      intentional: false,
    });
    expect(partial).toBeNull();
  });

  test("double-sample intersection keeps only findings present in both samples, rejecting a transient one-frame finding", () => {
    const stable: LayoutFinding = { kind: "clipped-control", selector: "button.submit", axis: "x", overflowPx: 30, severity: "error" };
    const transient: LayoutFinding = { kind: "text-off-viewport", selector: "p in intro", axis: "x", overflowPx: 40, severity: "error" };
    expect(intersectLayoutFindings([stable, transient], [stable])).toEqual([stable]);
  });

  test("describeLayoutFinding produces a concise selector/kind/axis/overflow/viewport description", () => {
    const finding: LayoutFinding = { kind: "clipped-control", selector: "button.submit", axis: "x", overflowPx: 30, severity: "error" };
    const text = describeLayoutFinding(finding, { width: 1024, height: 768 });
    expect(text).toContain("clipped-control");
    expect(text).toContain("button.submit");
    expect(text).toContain("x-axis");
    expect(text).toContain("30px");
    expect(text).toContain("1024px");
  });

  test("classifyLayoutFindings orchestrates every candidate kind in one sample", () => {
    const sample: LayoutAuditSample = {
      viewport: { width: 1000, height: 800 },
      scrollWidth: 1000,
      controls: [{
        selector: "button.submit",
        rect: rect({ left: 40, top: 40, width: 30, height: 20 }),
        ancestorClips: true,
        ancestorClipAxis: "x",
        ancestorClipPx: 26,
        intentional: false,
      }],
      texts: [{
        selector: "p in intro",
        rect: rect({ left: -60, top: 10, width: 200, height: 20 }),
        intentional: false,
      }],
      occlusions: [],
    };
    const findings = classifyLayoutFindings(sample);
    expect(findings.map((finding) => finding.kind).sort()).toEqual(["clipped-control", "text-off-viewport"]);
  });
});

describe("open-time layout-audit gate (client) (U9)", () => {
  test("lifts the curtain once the double-sampled audit finds nothing (clean result)", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);

        window = installReviewClient(html, baseUrl, tracker.fetch, () => null, {
          layoutAuditConfig: {
            settleMs: 1,
            sampleGapMs: 1,
            failOpenMs: 10_000,
            collectSample: () => ({ viewport: { width: 1024, height: 768 }, scrollWidth: 1024, controls: [], texts: [], occlusions: [] }),
          },
        });
        // hydrateChat (1) + hydrateFeedback (1) + hydrateReviewState (2). The injected 1ms
        // timers race ahead of these real network round trips, so the curtain may already be
        // lifted by the time this settles - only the eventual state is asserted below.
        await settleClientRequests(tracker, 4);

        const curtain = queryHtml(window.document, "[data-layout-curtain]")!;
        await new Promise((resolve) => setTimeout(resolve, 60));
        expect(curtain.hasAttribute("hidden")).toBe(true);
        expect(await readFeedback(planDir)).toHaveLength(0);
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("the real DOM collector (no injected sample) runs against the rendered page without throwing and lifts the curtain", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);

        // No collectSample override: this exercises the actual collectRealSample DOM scrape
        // (getBoundingClientRect/getComputedStyle walk) against the rendered happy-dom document.
        // happy-dom does no real layout, so every rect comes back zero-area and the audit finds
        // nothing - the point here is that the collector itself runs end to end without
        // throwing, not that it detects anything.
        window = installReviewClient(html, baseUrl, tracker.fetch, () => null, {
          layoutAuditConfig: { settleMs: 1, sampleGapMs: 1, failOpenMs: 5000 },
        });
        await settleClientRequests(tracker, 4);

        const curtain = queryHtml(window.document, "[data-layout-curtain]")!;
        await new Promise((resolve) => setTimeout(resolve, 60));
        expect(curtain.hasAttribute("hidden")).toBe(true);
        expect(await readFeedback(planDir)).toHaveLength(0);
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("keeps the curtain up with an issue banner and posts exactly one deduped feedback warning when a severe failure is proven in both samples; Show anyway then overrides it", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);

        const failingSample = () => ({
          viewport: { width: 1024, height: 768 },
          scrollWidth: 1024,
          controls: [{
            selector: "button.submit",
            rect: { top: 10, left: 30, right: 60, bottom: 30, width: 30, height: 20 },
            ancestorClips: true,
            ancestorClipAxis: "x",
            ancestorClipPx: 40,
            intentional: false,
          }],
          texts: [],
          occlusions: [],
        });

        window = installReviewClient(html, baseUrl, tracker.fetch, () => null, {
          layoutAuditConfig: { settleMs: 1, sampleGapMs: 1, failOpenMs: 10_000, collectSample: failingSample },
        });
        // hydrateChat (1) + hydrateFeedback (1) + hydrateReviewState (2) + the audit's own POST /api/feedback.
        await settleClientRequests(tracker, 5);

        const curtain = queryHtml(window.document, "[data-layout-curtain]")!;
        const showAnyway = queryHtml(window.document, "[data-curtain-show-anyway]")!;
        expect(curtain.hasAttribute("hidden")).toBe(false);
        expect(curtain.getAttribute("data-curtain-state")).toBe("failed");
        expect(queryHtml(window.document, "[data-curtain-message]")?.textContent).toContain("reported to the agent");

        const feedback = await readFeedback(planDir);
        expect(feedback).toHaveLength(1);
        expect(feedback[0]!.body).toContain("clipped-control");
        expect(feedback[0]!.body).toContain("button.submit");
        expect(feedback[0]!.body).toContain("x-axis");
        expect(feedback[0]!.body).toContain("1024px");

        showAnyway.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));
        expect(curtain.hasAttribute("hidden")).toBe(true);

        // Re-samples never post a second time (de-duped): confirm no extra fetch snuck in.
        await new Promise((resolve) => setTimeout(resolve, 60));
        expect(await readFeedback(planDir)).toHaveLength(1);
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("lifts via the bounded fail-open timeout when the audit is still inconclusive at the deadline, without posting any feedback", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);

        window = installReviewClient(html, baseUrl, tracker.fetch, () => null, {
          layoutAuditConfig: {
            settleMs: 100_000,
            sampleGapMs: 100_000,
            failOpenMs: 20,
            collectSample: () => {
              throw new Error("should never be called before fail-open fires");
            },
          },
        });
        await settleClientRequests(tracker, 4);

        // The 20ms fail-open deadline may already have fired by the time these real network
        // fetches settle, so only the eventual lifted state is asserted below.
        const curtain = queryHtml(window.document, "[data-layout-curtain]")!;
        await new Promise((resolve) => setTimeout(resolve, 80));
        expect(curtain.hasAttribute("hidden")).toBe(true);
        expect(await readFeedback(planDir)).toHaveLength(0);
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("Show anyway immediately overrides the curtain even while the audit is still pending", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);

        window = installReviewClient(html, baseUrl, tracker.fetch, () => null, {
          layoutAuditConfig: {
            settleMs: 100_000,
            sampleGapMs: 100_000,
            failOpenMs: 100_000,
            collectSample: () => {
              throw new Error("should never be called");
            },
          },
        });
        await settleClientRequests(tracker, 4);

        const curtain = queryHtml(window.document, "[data-layout-curtain]")!;
        const showAnyway = queryHtml(window.document, "[data-curtain-show-anyway]")!;
        expect(curtain.hasAttribute("hidden")).toBe(false);

        showAnyway.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));
        expect(curtain.hasAttribute("hidden")).toBe(true);
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });

  test("the audit never throws when document.fonts is unavailable, and still resolves to a clean lift", async () => {
    await withFixture("minimal-plan", async (planDir) => {
      const server = await servePlan(planDir, 0);
      let window: Window | undefined;
      try {
        if (server.port === undefined) throw new Error("Test server did not bind a port");
        const baseUrl = `http://localhost:${server.port}/`;
        const html = await (await fetch(baseUrl)).text();
        const tracker = trackClientFetch(baseUrl);

        // happy-dom has no document.fonts at all (unlike a real browser) - installing here
        // exercises the guard for free, with no extra setup needed.
        window = installReviewClient(html, baseUrl, tracker.fetch, () => null, {
          layoutAuditConfig: {
            settleMs: 1,
            sampleGapMs: 1,
            failOpenMs: 10_000,
            collectSample: () => ({ viewport: { width: 1024, height: 768 }, scrollWidth: 1024, controls: [], texts: [], occlusions: [] }),
          },
        });
        expect((window.document as unknown as { fonts?: unknown }).fonts).toBeUndefined();
        await settleClientRequests(tracker, 4);

        const curtain = queryHtml(window.document, "[data-layout-curtain]")!;
        await new Promise((resolve) => setTimeout(resolve, 60));
        expect(curtain.hasAttribute("hidden")).toBe(true);

        // The rest of the client still works: no exception broke initialization.
        const modeToggle = queryHtml(window.document, "[data-mode-toggle]")!;
        modeToggle.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true }));
        expect(modeToggle.getAttribute("aria-pressed")).toBe("true");
      } finally {
        window?.close();
        server.stop(true);
      }
    });
  });
});

describe("interactive command documentation contracts", () => {
  test("/generate-visual-plan documents MDX, local bridge review, and dependency boundaries", async () => {
    const doc = await readFile(join(repoRoot, "plugins", "Muse", "commands", "generate-visual-plan.md"), "utf8");

    expect(doc).toMatch(/interactive MDX visual implementation plan/i);
    expect(doc).toMatch(/plan\.mdx/);
    expect(doc).toMatch(/local review/i);
    expect(doc).toMatch(/local bridge|local review URL|server\.ts/i);
    expect(doc).toMatch(/Do not use Agent Native|No Agent Native/i);
    expect(doc).toMatch(/Do not add React|No React/i);
    expect(doc).toMatch(/React DOM/i);
    expect(doc).toMatch(/@agent-native\/\*/);
  });

  test("/generate-visual-recap documents MDX recap artifacts, local rendering, and dependency boundaries", async () => {
    const doc = await readFile(join(repoRoot, "plugins", "Muse", "commands", "generate-visual-recap.md"), "utf8");

    expect(doc).toMatch(/interactive Muse recap/i);
    expect(doc).toMatch(/plan\.mdx/);
    expect(doc).toMatch(/visual-explainer\.json/);
    expect(doc).toMatch(/Render and serve locally|interactive-plan tools|local/i);
    expect(doc).toMatch(/No Agent Native|Do not use Agent Native/i);
    expect(doc).toMatch(/No React|Do not add React/i);
    expect(doc).toMatch(/hosted Plan MCP/i);
  });
});
