import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { z } from "zod";

import { allowedChildren, type ComponentSpec, type Family } from "../plugins/Muse/components/define";

export const DEFAULT_COMPONENTS_DIR = join(import.meta.dir, "../plugins/Muse/components");
const FILES = ["schema.ts", "render.tsx", "example.mdx", "README.md"];
const KINDS: Record<Family, string> = { poncho: "Document", recipe: "Recipe", muse: "Muse" };
const PROPS_START = "<!-- props:start -->";
const PROPS_END = "<!-- props:end -->";

interface Loaded {
  folder: string;
  spec: ComponentSpec;
  example: string;
  readme: string;
}

async function loadComponents(dir: string): Promise<Loaded[]> {
  const folders = (await readdir(dir, { withFileTypes: true })).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
  const loaded: Loaded[] = [];
  for (const folder of folders) {
    const present = await readdir(join(dir, folder));
    const missing = FILES.filter((file) => !present.includes(file));
    if (missing.length > 0) throw new Error(`${folder}/ is missing ${missing.join(", ")}`);
    const spec = (await import(pathToFileURL(join(dir, folder, "schema.ts")).href)).default as ComponentSpec;
    if (spec?.name !== folder) throw new Error(`${folder}/schema.ts: name "${spec?.name}" does not match its folder "${folder}"`);
    loaded.push({ folder, spec, example: await readFile(join(dir, folder, "example.mdx"), "utf8"), readme: await readFile(join(dir, folder, "README.md"), "utf8") });
  }
  for (const { folder, spec } of loaded) {
    if ((spec.children === "pipe") !== (typeof spec.fromPipe === "function")) throw new Error(`${folder}/schema.ts: a "pipe" children rule and fromPipe go together`);
  }
  const names = new Set(loaded.map((c) => c.folder));
  for (const { folder, spec } of loaded) {
    const allowed = allowedChildren(spec.children);
    for (const child of Array.isArray(allowed) ? allowed : []) {
      if (!names.has(child)) throw new Error(`${folder}/schema.ts: children rule names <${child}>, which has no folder`);
    }
  }
  return loaded;
}

function registrySource(components: Loaded[]): string {
  const imports = components.flatMap(({ folder }) => [
    `import ${folder}Render from "./${folder}/render";`,
    `import ${folder}Spec from "./${folder}/schema";`,
  ]);
  const entries = components.map(({ folder }) => `  ${folder}: { spec: ${folder}Spec, render: ${folder}Render },`);
  return `${[...imports, 'import type { RegistryEntry } from "./define";'].join("\n")}

export const registry = {
${entries.join("\n")}
} satisfies Record<string, RegistryEntry>;

export type ComponentName = keyof typeof registry;
`;
}

function showcaseSource(components: Loaded[]): string {
  const links = components.map(({ folder }) => `- [${folder}](#part-${folder})`);
  const sections = components.map(({ folder, spec, example }) => {
    const source = example.trim();
    const fence = "`".repeat(Math.max(3, ...[...source.matchAll(/`+/g)].map(([run]) => run.length + 1)));
    return [
      `<section className="doc muse-example" id="part-${folder}" data-example="${folder}" data-kind="${KINDS[spec.family]}" data-summary=${JSON.stringify(spec.summary)}>`,
      `## ${folder}`,
      spec.summary,
      source,
      `<details>\n<summary>MDX source</summary>\n\n${fence}mdx\n${source}\n${fence}\n\n</details>`,
      "</section>\n",
    ].join("\n\n");
  });
  return `---\ntitle: Muse components\n---\n\n# Muse components\n\n${components.length} parts, each rendered from its own \`example.mdx\`.\n\n<nav className="muse-explorer" aria-label="Parts" data-muse-explorer>\n\n${links.join("\n")}\n\n</nav>\n\n${sections.join("\n")}`;
}

type JsonSchema = { type?: string | string[]; enum?: unknown[]; items?: JsonSchema; anyOf?: JsonSchema[]; properties?: Record<string, JsonSchema>; required?: string[]; $ref?: string };

function typeName(schema: JsonSchema): string {
  if (schema.enum) return schema.enum.map((v) => `\`${JSON.stringify(v)}\``).join(" \\| ");
  if (schema.anyOf) return schema.anyOf.map(typeName).join(" \\| ");
  if (schema.$ref) return "entry";
  if (schema.type === "array") {
    const inner = schema.items ? typeName(schema.items) : "value";
    return `${inner.includes("\\|") ? `(${inner})` : inner}[]`;
  }
  if (schema.type === "object") return "object";
  return Array.isArray(schema.type) ? schema.type.join(" \\| ") : (schema.type ?? "value");
}

function jsonSchema(spec: ComponentSpec): JsonSchema {
  return z.toJSONSchema(spec.props, { unrepresentable: "any", io: "input" }) as JsonSchema;
}

function propsTable(spec: ComponentSpec): string {
  const schema = jsonSchema(spec);
  const required = new Set(schema.required ?? []);
  const rows = Object.entries(schema.properties ?? {}).map(([name, prop]) => `| \`${name}\` | ${typeName(prop)} | ${required.has(name) ? "yes" : "no"} |`);
  const allowed = allowedChildren(spec.children);
  const children = spec.children === "pipe" ? "pipe rows, or none when the props are given" : allowed === "none" ? "none" : allowed === "any" ? "Markdown" : allowed.map((n) => `\`<${n}>\``).join(", ");
  return `| Prop | Type | Required |\n| --- | --- | --- |\n${rows.join("\n")}\n\nChildren: ${children}.`;
}

function readmeSource({ folder, spec, readme }: Loaded): string {
  const start = readme.indexOf(PROPS_START);
  const end = readme.indexOf(PROPS_END);
  if (start === -1 || end < start) throw new Error(`${folder}/README.md needs ${PROPS_START} and ${PROPS_END}`);
  return `${readme.slice(0, start + PROPS_START.length)}\n${propsTable(spec)}\n${readme.slice(end)}`;
}

function schemasSource(components: Loaded[]): string {
  const out = Object.fromEntries(components.map(({ folder, spec }) => [folder, { family: spec.family, summary: spec.summary, children: spec.children, block: spec.block, props: jsonSchema(spec) }]));
  return `${JSON.stringify(out, null, 2)}\n`;
}

export async function registryOutputs(dir = DEFAULT_COMPONENTS_DIR): Promise<Record<string, string>> {
  const components = await loadComponents(dir);
  const docs: Record<string, string> = {};
  if (dir === DEFAULT_COMPONENTS_DIR) {
    const file = "../skills/do-muse/references/mdx-components.md";
    const reference = await readFile(join(dir, file), "utf8");
    const start = "<!-- registry:start -->";
    const end = "<!-- registry:end -->";
    const before = reference.indexOf(start);
    const after = reference.indexOf(end);
    if (before < 0 || after <= before) throw new Error("Missing component index boundaries in " + file);
    const rows = components.map(({ folder, spec }) =>
      "| [" + folder + "](../../../components/" + folder + "/README.md) | " + spec.summary.replaceAll("|", "\\|") + " |",
    );
    docs[file] = [reference.slice(0, before) + start, "| Component and props | Use |", "| --- | --- |", ...rows, reference.slice(after)].join("\n");
  }
  return {
    ...docs,
    "registry.generated.ts": registrySource(components),
    "showcase.generated.mdx": showcaseSource(components),
    "schemas.generated.json": schemasSource(components),
    ...Object.fromEntries(components.map((c) => [`${c.folder}/README.md`, readmeSource(c)])),
  };
}

export async function generateRegistry(dir = DEFAULT_COMPONENTS_DIR): Promise<string[]> {
  const outputs = await registryOutputs(dir);
  await Promise.all(Object.entries(outputs).map(([file, text]) => writeFile(join(dir, file), text)));
  return Object.keys(outputs);
}

export async function staleRegistryFiles(dir = DEFAULT_COMPONENTS_DIR): Promise<string[]> {
  const outputs = await registryOutputs(dir);
  const stale: string[] = [];
  for (const [file, text] of Object.entries(outputs)) {
    const current = await readFile(join(dir, file), "utf8").catch(() => null);
    if (current !== text) stale.push(file);
  }
  return stale;
}

if (import.meta.main) {
  if (process.argv.includes("--check")) {
    const stale = await staleRegistryFiles();
    if (stale.length > 0) {
      console.error(`Stale generated files: ${stale.join(", ")}. Run: vp run registry:gen`);
      process.exit(1);
    }
    console.log("registry: current");
  } else {
    console.log(`registry: wrote ${(await generateRegistry()).join(", ")}`);
  }
}
