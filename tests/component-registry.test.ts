import { describe, expect, test } from "bun:test";
import { cp, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { renderPage } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/render-page.ts";
import { generateRegistry, staleRegistryFiles } from "../scripts/gen-registry.ts";

const root = join(import.meta.dir, "..");
const componentsDir = join(root, "plugins/Muse/components");
const MARKERS: Record<string, string> = {
  Ask: 'data-block="ask"',
  Checklist: 'data-block="checklist"',
  Approve: 'data-block="approve"',
  Callout: 'data-block="callout"',
  DecisionMatrix: 'data-block="table"',
  RiskRegister: 'data-block="table"',
  Pending: 'class="muse-pending"',
  PlanSummary: 'data-block="callout"',
  Mermaid: 'class="muse-diagram"',
  Wireframe: 'class="muse-wireframe"',
  Chart: 'data-block="chart"',
  Event: 'data-block="event"',
  Timeline: 'data-block="timeline"',
  Code: 'data-block="code"',
  Diff: 'data-block="diff"',
  FileTree: 'data-block="tree"',
  Figure: 'data-block="figure"',
  Stat: 'class="doc-stat"',
  StatusBoard: 'data-block="stats"',
  StatusChip: 'class="doc-chip"',
  Stats: 'data-block="stats"',
  Step: 'data-block="step"',
  Steps: 'data-block="steps"',
  Tab: 'data-block="tab"',
  Table: 'data-block="table"',
  Tabs: 'data-block="tabs"',
};
const PONCHO_PARTS = Object.keys(MARKERS).sort();

async function withRegistryCopy(run: (dir: string) => Promise<void>) {
  const temp = await mkdtemp(join(root, "node_modules", ".muse-registry-"));
  const dir = join(temp, "components");
  try {
    await cp(componentsDir, dir, { recursive: true });
    for (const file of ["skills/do-muse/tools/interactive-plan/raw-html-policy.ts", "design/patterns/document.ts"]) {
      await cp(join(componentsDir, "..", file), join(temp, file));
    }
    await run(dir);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
}

async function renderError(source: string, path = "docs/plan.mdx"): Promise<string> {
  const error = await renderPage({ source, format: "mdx", path }).catch((caught: unknown) => caught);
  expect(error).toBeInstanceOf(Error);
  return (error as Error).message;
}

describe("component registry", () => {
  test("has one folder per Poncho part, each with schema, render, example and README", async () => {
    const folders = (await readdir(componentsDir, { withFileTypes: true })).filter((e) => e.isDirectory()).map((e) => e.name).sort();
    expect(folders).toEqual(PONCHO_PARTS);
    for (const name of folders) {
      expect((await readdir(join(componentsDir, name))).sort()).toEqual(["README.md", "example.mdx", "render.tsx", "schema.ts"]);
    }
  });

  test("generated files match the component folders", async () => {
    expect(await staleRegistryFiles(componentsDir)).toEqual([]);
  });

  test("a new component folder makes the registry stale until it is regenerated", async () => {
    await withRegistryCopy(async (dir) => {
      await cp(join(dir, "Callout"), join(dir, "Notice"), { recursive: true });
      await writeFile(join(dir, "Notice/schema.ts"), (await Bun.file(join(dir, "Callout/schema.ts")).text()).replace('name: "Callout"', 'name: "Notice"'));
      await writeFile(join(dir, "Notice/example.mdx"), '<Notice tone="tip" title="New">A new part.</Notice>\n');
      const stale = await staleRegistryFiles(dir);
      expect(stale).toContain("registry.generated.ts");
      expect(stale).toContain("showcase.generated.mdx");
      await generateRegistry(dir);
      expect(await staleRegistryFiles(dir)).toEqual([]);
    });
  });

  test("a schema whose name does not match its folder is refused", async () => {
    await withRegistryCopy(async (dir) => {
      await writeFile(join(dir, "Callout/schema.ts"), (await Bun.file(join(dir, "Callout/schema.ts")).text()).replace('name: "Callout"', 'name: "Callouts"'));
      const error = await generateRegistry(dir).catch((caught: unknown) => caught);
      expect(String(error)).toContain("Callout/schema.ts");
      expect(String(error)).toContain("Callouts");
    });
  });
});

describe("prop validation names file, line and column", () => {
  test("a bad enum value", async () => {
    const message = await renderError("# Plan\n\nIntro.\n\n<Callout tone=\"loud\" title=\"Hi\">\nBody.\n</Callout>\n");
    expect(message).toContain("docs/plan.mdx:5:1");
    expect(message).toContain("<Callout>");
    expect(message).toContain("tone");
  });

  test("a missing required prop", async () => {
    const message = await renderError("# Plan\n\n<Figure>\nNo caption.\n</Figure>\n");
    expect(message).toContain("docs/plan.mdx:3:1");
    expect(message).toContain("<Figure>");
    expect(message).toContain("caption");
  });

  test("an expression of the wrong type, inline and indented", async () => {
    const message = await renderError("# Plan\n\n- item <Code code={42} />\n");
    expect(message).toContain("docs/plan.mdx:3:8");
    expect(message).toContain("<Code>");
    expect(message).toContain("code");
  });

  test("an unknown prop", async () => {
    const message = await renderError("<Callout colour=\"red\">Hi</Callout>\n");
    expect(message).toContain("docs/plan.mdx:1:1");
    expect(message).toContain("colour");
  });

  test("an unknown component lists the known ones", async () => {
    const message = await renderError("# Plan\n\n<UnknownSummary title=\"x\" />\n");
    expect(message).toContain("docs/plan.mdx:3:1");
    expect(message).toContain("UnknownSummary");
    expect(message).toContain("Callout");
  });

  test("a child the parent does not allow", async () => {
    const message = await renderError("<Tabs label=\"Ways\">\n  <Step title=\"One\" />\n</Tabs>\n");
    expect(message).toContain("docs/plan.mdx:2:3");
    expect(message).toContain("<Tabs>");
    expect(message).toContain("Tab");
  });

  test("children on a part that takes none", async () => {
    const message = await renderError("<Table columns={[\"A\"]} rows={[[\"1\"]]}>\nExtra\n</Table>\n");
    expect(message).toContain("docs/plan.mdx:1:1");
    expect(message).toContain("<Table>");
  });

  test("lines count from the top of the file, frontmatter included", async () => {
    const message = await renderError("---\ntitle: Plan\n---\n\n<Callout tone=\"loud\">Hi</Callout>\n");
    expect(message).toContain("docs/plan.mdx:5:1");
  });
});

describe("component JSX inside expressions is refused at its position", () => {
  test("a forbidden child hidden in an expression", async () => {
    const message = await renderError('# Plan\n\n{true && <Steps label="X"><Code code="bad" /></Steps>}\n');
    expect(message).toContain("docs/plan.mdx:3:10");
    expect(message).toContain("<Steps>");
  });

  test("a bad prop in an expression keeps its location", async () => {
    const message = await renderError("Intro\n\n{<Code code={45} />}\n");
    expect(message).toContain("docs/plan.mdx:3:2");
    expect(message).toContain("<Code>");
  });

  test("an unregistered component reached through an expression", async () => {
    const message = await renderError('Intro\n\n{<StatusChip label="ok" tone="ok" />}\n');
    expect(message).toContain("docs/plan.mdx:3:2");
    expect(message).toContain("StatusChip");
  });

  test("component JSX in a prop value", async () => {
    const message = await renderError('<Callout title={<Code code="x" />}>Hi</Callout>\n');
    expect(message).toContain("docs/plan.mdx:1:17");
    expect(message).toContain("<Code>");
  });

  test("scalar expressions and lowercase HTML in expressions still render", async () => {
    const html = await renderPage({ source: "Sum {1 + 1} and {<em>soft</em>}\n", format: "mdx", path: "docs/plan.mdx" });
    expect(html).toContain("Sum 2");
    expect(html).toContain("<em>soft</em>");
  });
});

describe("children props cannot bypass the children rule", () => {
  test("spread children on a parent that takes only its own parts", async () => {
    const message = await renderError('Intro\n\n<Steps label="X" {...{ children: "bad" }} />\n');
    expect(message).toContain("docs/plan.mdx:3:1");
    expect(message).toContain("<Steps>");
  });

  test("a direct children prop on a part that takes none", async () => {
    const message = await renderError('<Code code="x" children="bad" />\n');
    expect(message).toContain("docs/plan.mdx:1:1");
    expect(message).toContain("<Code>");
    expect(message).toContain("children");
  });
});

describe("registry names cannot be shadowed", () => {
  test("an import named like a registry part", async () => {
    const message = await renderError('# Plan\n\nimport { Code } from "../plugins/Muse/design/patterns/react/document.tsx"\n\n<Code code="x" bogus="y" />\n');
    expect(message).toContain("docs/plan.mdx:3:");
    expect(message).toContain("Code");
  });

  test("an export named like a registry part", async () => {
    const message = await renderError("export const Code = () => <b>other</b>\n\n<Code code={45} />\n");
    expect(message).toContain("docs/plan.mdx:1:");
    expect(message).toContain("Code");
  });
});

describe("text props keep their exact value", () => {
  test("file names are not trimmed", async () => {
    const html = await renderPage({ source: '<FileTree label="src" entries={[{ name: " a " }, { name: "a" }]} />\n', format: "mdx", path: "docs/plan.mdx" });
    expect(html).toContain("> a <");
  });

  test("a blank file name is still refused", async () => {
    const message = await renderError('<FileTree label="src" entries={[{ name: "  " }]} />\n');
    expect(message).toContain("docs/plan.mdx:1:1");
    expect(message).toContain("entries.0.name");
  });
});

describe("every export form that binds a registry name is refused", () => {
  const cases: [string, string, string][] = [
    ["an aliased export", 'export const x = () => <b>other</b>\nexport { x as Code }\n\n<Code code={45} />\n', "docs/plan.mdx:2:15"],
    ["a re-export", 'export { Code } from "IMP"\n\n<Code code="x" bogus="y" />\n', "docs/plan.mdx:1:10"],
    ["an aliased re-export", 'export { Callout as Code } from "IMP"\n\nHi\n', "docs/plan.mdx:1:21"],
    ["a namespace re-export", 'export * as Tabs from "IMP"\n\nHi\n', "docs/plan.mdx:1:13"],
    ["a named default function", "export default function Code() { return null }\n\nHi\n", "docs/plan.mdx:1:25"],
  ];
  for (const [name, source, at] of cases) {
    test(name, async () => {
      const message = await renderError(source.replace("IMP", "../plugins/Muse/design/patterns/react/document.tsx"));
      expect(message).toContain(at);
      expect(message).toContain("is a Muse component");
    });
  }
});

describe("only registry parts and HTML tags may appear as JSX", () => {
  const raw = 'import { StatusChip as RAWNAME } from "../plugins/Muse/design/patterns/react/document.tsx"\n\n';
  for (const alias of ["_Raw", "$Raw"]) {
    test(`${alias} in an expression`, async () => {
      const message = await renderError(`${raw.replace("RAWNAME", alias)}{<${alias} tone="ok" label="raw" />}\n`);
      expect(message).toContain("docs/plan.mdx:3:2");
      expect(message).toContain(`<${alias}>`);
    });

    test(`${alias} as a document tag`, async () => {
      const message = await renderError(`${raw.replace("RAWNAME", alias)}<${alias} tone="ok" label="raw" />\n`);
      expect(message).toContain("docs/plan.mdx:3:1");
      expect(message).toContain(`<${alias}>`);
    });
  }

  test("a dotted name as a document tag", async () => {
    const message = await renderError('export const ui = { Box: () => null }\n\n<ui.Box />\n');
    expect(message).toContain("docs/plan.mdx:3:1");
    expect(message).toContain("<ui.Box>");
  });

  test("lowercase, custom-element and namespaced HTML tags still render", async () => {
    const html = await renderPage({ source: "<em>a</em> <my-el>b</my-el> {<span>c</span>}\n", format: "mdx", path: "docs/plan.mdx" });
    expect(html).toContain("<em>a</em>");
    expect(html).toContain("<my-el>b</my-el>");
    expect(html).toContain("<span>c</span>");
  });
});

describe("restricted children are read once", () => {
  test("an iterable that changes on its second read renders what was checked", async () => {
    const html = await renderPage({ source: '<Steps label="X" children={{ *[Symbol.iterator]() { yield this.n++ ? "bad" : " " }, n: 0 }} />\n', format: "mdx", path: "docs/plan.mdx" });
    expect(html).toContain('data-block="steps"');
    expect(html).not.toContain(">bad<");
  });
});

describe("children that React cannot read keep their location", () => {
  test("an object child", async () => {
    const message = await renderError('<Steps label="x" children={{ bad: 1 }} />\n');
    expect(message).toContain("docs/plan.mdx:1:1");
    expect(message).toContain("<Steps>");
  });
});

describe("aliases that bind only another name are allowed", () => {
  for (const [name, line] of [
    ["an aliased import", 'import { Code as Raw } from "../plugins/Muse/design/patterns/react/document.tsx"\n\nImported: {typeof Raw}\n\n'],
    ["an aliased re-export", 'export { Code as Raw } from "../plugins/Muse/design/patterns/react/document.tsx"\n\n'],
  ]) {
    test(`${name} renders and leaves <Code> checked`, async () => {
      const html = await renderPage({ source: `${line}<Code code="ok" />\n`, format: "mdx", path: "docs/plan.mdx" });
      expect(html).toContain('data-block="code"');
      const message = await renderError(`${line}<Code code={45} />\n`);
      expect(message).toContain("<Code>: code:");
    });
  }
});

describe("names that collide with Object members are unknown components", () => {
  for (const name of ["__proto__", "__defineGetter__", "__lookupGetter__"]) {
    test(`<${name} /> fails with its location`, async () => {
      const message = await renderError(`Intro\n\n<${name} />\n`);
      expect(message).toContain("docs/plan.mdx:3:1");
      expect(message).toContain(`Unknown component <${name}>`);
    });
  }
});

describe("every example renders", () => {
  for (const name of PONCHO_PARTS) {
    test(`${name}/example.mdx`, async () => {
      const source = await Bun.file(join(componentsDir, name, "example.mdx")).text();
      const html = await renderPage({ source, format: "mdx", path: `${name}/example.mdx` });
      expect(html).toContain(MARKERS[name]);
    });
  }

  test("the generated showcase includes the core document blocks", async () => {
    const source = await Bun.file(join(componentsDir, "showcase.generated.mdx")).text();
    const html = await renderPage({ source, format: "mdx", path: "showcase.generated.mdx" });
    for (const kind of ["callout", "figure", "table", "code", "diff", "tabs", "tab", "steps", "step", "tree", "stats"]) {
      expect(html).toContain(`data-block="${kind}"`);
    }
    expect(html).toContain('class="doc-stat"');
  });
});
