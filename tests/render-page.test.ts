import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import puppeteer, { type Browser } from "puppeteer";

import { renderPage, renderPageFile } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/render-page.ts";

const root = join(import.meta.dir, "..");
const runtimeEntry = join(root, "plugins/Muse/skills/do-muse/tools/interactive-plan/runtime-entry.ts");

const markdown = `---
title: Release notes
---

# Release notes

Retries are *on* for every plan.

<script>document.documentElement.dataset.pwned = "md"</script>

- First item
- Second item
`;

const mdx = `---
title: Billing retry
---

# Billing retry

We retry failed charges **four** times.

<Callout tone="warn" title="Ship after QA">
Retries don't start until QA signs off.
</Callout>
`;

let dir: string;

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "muse-render-page-"));
});

afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe("render-page: Poncho document renderer", () => {
  test("a plain .md renders through compile, run and SSR into a Poncho page", async () => {
    const html = await renderPage({ source: markdown, format: "md" });
    expect(html).toStartWith("<!doctype html>");
    expect(html).toContain("<title>Release notes</title>");
    expect(html).toContain('<article class="doc"');
    expect(html).toContain("<h1>Release notes</h1>");
    expect(html).toContain("<em>on</em>");
    expect(html).toContain("<li>Second item</li>");
    expect(html).not.toContain("title: Release notes");
    expect(html).not.toContain("pwned");
    expect(html).toContain('href="design/patterns/tokens.css"');
    expect(html).toContain('href="design/patterns/patterns.css"');
    expect(html).toContain('href="design/patterns/document.css"');
  });

  test("an .mdx with a Callout renders Poncho's server component", async () => {
    const html = await renderPage({ source: mdx, format: "mdx" });
    expect(html).toContain("<title>Billing retry</title>");
    expect(html).toMatch(/<div class="doc-callout" id="[^"]+" data-block-id="[^"]+" data-block="callout" data-tone="warn" role="note">/);
    expect(html).toContain("Ship after QA");
    expect(html).toContain("<strong>four</strong>");
  });

  test("every page carries a strict CSP with hashes and no unsafe-inline", async () => {
    const html = await renderPage({ source: mdx, format: "mdx" });
    const csp = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/)?.[1] ?? "";
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("style-src 'self'");
    expect(csp).toMatch(/script-src 'sha256-[A-Za-z0-9+/=]+'/);
    expect(csp).not.toContain("unsafe-inline");
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
    expect(scripts.length).toBeGreaterThan(0);
    for (const body of scripts) {
      const hash = new Bun.CryptoHasher("sha256").update(body).digest("base64");
      expect(csp).toContain(`'sha256-${hash}'`);
    }
  });

  test("an unknown component fails the build and names it", async () => {
    const error = await renderPage({ source: "<PlanSummary />\n", format: "mdx" }).catch((caught: unknown) => caught);
    expect(String(error)).toContain("PlanSummary");
  });

  test("runtime render --renderer=poncho writes the Poncho page and its CSS next to it", async () => {
    const planDir = join(dir, "flag");
    await Bun.write(join(planDir, "plan.mdx"), mdx);
    const proc = Bun.spawnSync(["bun", runtimeEntry, "render", planDir, "--renderer=poncho"], { cwd: root });
    expect(proc.stderr.toString()).toBe("");
    expect(proc.exitCode).toBe(0);
    const index = await readFile(join(planDir, "dist/index.html"), "utf8");
    expect(index).toContain('data-block="callout"');
    expect(existsSync(join(planDir, "dist/design/patterns/tokens.css"))).toBe(true);
    const exported = await readFile(join(planDir, "dist/static-export.html"), "utf8");
    expect(exported).toContain('data-block="callout"');
    expect(exported).not.toContain('rel="stylesheet"');
  });
});

describe("render-page: Markdown never runs code", () => {
  const probe = "# Probe\n\nplatform {process.platform}\n";

  for (const name of ["plan.md", "plan.MD", "notes.Md"]) {
    test(`${name} renders braces as text`, async () => {
      const file = join(dir, `md-${name}`, name);
      await Bun.write(file, probe);
      const { indexPath } = await renderPageFile(file);
      const html = await readFile(indexPath, "utf8");
      expect(html).toContain("platform {process.platform}");
      expect(html).not.toContain(`platform ${process.platform}`);
    });
  }

  for (const name of ["notes.txt", "plan.markdown", "plan"]) {
    test(`${name} is rejected before anything is written`, async () => {
      const folder = join(dir, `reject-${name}`);
      const file = join(folder, name);
      await Bun.write(file, probe);
      const error = await renderPageFile(file).catch((caught: unknown) => caught);
      expect(String(error)).toContain("only .md and .mdx");
      expect(existsSync(join(folder, "dist"))).toBe(false);
    });
  }

  test(".mdx still runs its expressions", async () => {
    const html = await renderPage({ source: "Sum {1 + 1}\n", format: "mdx" });
    expect(html).toContain("<p>Sum 2</p>");
  });
});

describe("runtime serve with --renderer=poncho", () => {
  test("is refused before anything is written", async () => {
    const planDir = join(dir, "serve-flag");
    await Bun.write(join(planDir, "plan.mdx"), "# Hello\n\nPlain words.\n");
    const render = Bun.spawnSync(["bun", runtimeEntry, "render", planDir, "--renderer=poncho"], { cwd: root });
    expect(render.exitCode).toBe(0);
    const before = await Promise.all(["index.html", "static-export.html"].map((file) => readFile(join(planDir, "dist", file), "utf8")));
    const serve = Bun.spawn(["bun", runtimeEntry, "serve", planDir, "0", "--renderer=poncho"], { cwd: root, stdout: "pipe", stderr: "pipe" });
    const timer = setTimeout(() => serve.kill(), 3000);
    const exitCode = await serve.exited;
    clearTimeout(timer);
    expect(exitCode).not.toBe(0);
    expect(await new Response(serve.stderr).text()).toContain("render only");
    const after = await Promise.all(["index.html", "static-export.html"].map((file) => readFile(join(planDir, "dist", file), "utf8")));
    expect(after).toEqual(before);
  }, 15_000);
});

describe("render-page runs each document once", () => {
  test("index.html and static-export.html come from one run", async () => {
    const planDir = join(dir, "once");
    await Bun.write(join(planDir, "plan.mdx"), "# Once\n\nRun {(globalThis.__museRuns = (globalThis.__museRuns ?? 0) + 1)}\n");
    delete (globalThis as { __museRuns?: number }).__museRuns;
    const { indexPath, staticExportPath } = await renderPageFile(planDir);
    const article = async (path: string) => (await readFile(path, "utf8")).match(/<article class="doc">([\s\S]*?)<\/article>/)?.[1];
    expect((globalThis as { __museRuns?: number }).__museRuns).toBe(1);
    expect(await article(staticExportPath)).toBe(await article(indexPath));
  });
});

describe("runtime default path", () => {
  test("the legacy render does not load the Poncho renderer or React", async () => {
    const planDir = join(dir, "lazy");
    await Bun.write(join(planDir, "plan.mdx"), '<PlanSummary id="intro" title="Intro">Hello</PlanSummary>\n');
    const probe = join(dir, "loaded-probe.ts");
    await Bun.write(probe, 'process.on("exit", () => console.error(`LOADED ${Object.keys(require.cache).filter((k) => /react-dom|render-page\\.ts/.test(k)).length}`));\n');
    const proc = Bun.spawnSync(["bun", "--preload", probe, runtimeEntry, "render", planDir], { cwd: root });
    expect(proc.exitCode).toBe(0);
    expect(proc.stderr.toString().trim()).toBe("LOADED 0");
  });
});

const chromeAvailable = existsSync(await puppeteer.executablePath());

describe.skipIf(!chromeAvailable && !process.env.CI)("render-page CSP in Chrome", () => {
  let browser: Browser;

  beforeAll(async () => {
    browser = await puppeteer.launch({
      executablePath: await puppeteer.executablePath(),
      headless: true,
      args: process.env.CI ? ["--no-sandbox", "--disable-setuid-sandbox"] : [],
    });
  });

  afterAll(async () => {
    await browser?.close();
  });

  for (const file of ["index.html", "static-export.html"]) {
    test(`CSP blocks an inline script in ${file} while the page's own scripts and styles run`, async () => {
      const planDir = join(dir, `csp-${file}`);
      await Bun.write(join(planDir, "plan.mdx"), mdx);
      await renderPageFile(planDir);
      const path = join(planDir, "dist", file);
      const injected = (await readFile(path, "utf8")).replace("</body>", '<script>document.documentElement.dataset.pwned = "yes"</script></body>');
      await writeFile(path, injected);
      const page = await browser.newPage();
      try {
        await page.evaluateOnNewDocument(() => {
          document.addEventListener("securitypolicyviolation", (event) => {
            document.documentElement.dataset.violation = event.violatedDirective;
          });
        });
        await page.goto(pathToFileURL(path).href, { waitUntil: "load" });
        const result = await page.evaluate(() => ({
          pwned: document.documentElement.dataset.pwned ?? null,
          violation: document.documentElement.dataset.violation ?? null,
          theme: document.documentElement.dataset.theme ?? null,
          border: getComputedStyle(document.querySelector(".doc-callout")!).borderLeftStyle,
        }));
        expect(result.pwned).toBeNull();
        expect(result.violation).toStartWith("script-src");
        expect(result.theme === "light" || result.theme === "dark").toBe(true);
        expect(result.border).toBe("solid");
      } finally {
        await page.close();
      }
    });
  }

  test("assets checked out with CRLF line endings keep their CSP hashes", async () => {
    const copyRoot = await mkdtemp(join(root, "node_modules", ".muse-crlf-"));
    try {
      await cp(join(root, "plugins/Muse"), join(copyRoot, "Muse"), { recursive: true });
      for (const file of ["design/patterns/tabs.js", "design/patterns/document.css"]) {
        const path = join(copyRoot, "Muse", file);
        await writeFile(path, (await readFile(path, "utf8")).replace(/\r?\n/g, "\r\n"));
      }
      const planDir = join(dir, "crlf");
      await Bun.write(join(planDir, "plan.mdx"), `${mdx}\n<Tabs label="Ways"><Tab label="One">First.</Tab><Tab label="Two">Second.</Tab></Tabs>\n`);
      const proc = Bun.spawnSync(["bun", join(copyRoot, "Muse/skills/do-muse/tools/interactive-plan/runtime-entry.ts"), "render", planDir, "--renderer=poncho"], { cwd: root });
      expect(proc.stderr.toString()).toBe("");
      for (const file of ["index.html", "static-export.html"]) {
        const page = await browser.newPage();
        try {
          await page.evaluateOnNewDocument(() => {
            document.addEventListener("securitypolicyviolation", (event) => {
              document.documentElement.dataset.violation = event.violatedDirective;
            });
          });
          await page.goto(pathToFileURL(join(planDir, "dist", file)).href, { waitUntil: "load" });
          const result = await page.evaluate(() => ({
            violation: document.documentElement.dataset.violation ?? null,
            tabs: document.querySelectorAll('[role="tab"]').length,
            border: getComputedStyle(document.querySelector(".doc-callout")!).borderLeftStyle,
          }));
          expect(`${file} ${JSON.stringify(result)}`).toBe(`${file} ${JSON.stringify({ violation: null, tabs: 2, border: "solid" })}`);
        } finally {
          await page.close();
        }
      }
    } finally {
      await rm(copyRoot, { recursive: true, force: true });
    }
  }, 30_000);

  test("the theme toggle switches data-theme", async () => {
    const planDir = join(dir, "toggle");
    await Bun.write(join(planDir, "plan.mdx"), mdx);
    const { indexPath } = await renderPageFile(planDir);
    const page = await browser.newPage();
    try {
      await page.goto(pathToFileURL(indexPath).href, { waitUntil: "load" });
      const before = await page.evaluate(() => document.documentElement.dataset.theme);
      await page.click("[data-theme-toggle]");
      const after = await page.evaluate(() => document.documentElement.dataset.theme);
      expect(before).not.toBe(after);
    } finally {
      await page.close();
    }
  });
});

test("R1-01 MDX imports resolve next to the document", async () => {
  const dir = await mkdtemp(join(tmpdir(), "muse-r1-01-"));
  await writeFile(join(dir, "values.js"), "export const total = 42;\n");
  const file = join(dir, "plan.mdx");
  await writeFile(file, 'import { total } from "./values.js"\n\n# Total {total}\n');
  const result = await renderPageFile(file);
  expect((result as { parseError?: Error }).parseError).toBeUndefined();
  expect(await readFile(result.indexPath, "utf8")).toContain("Total 42");
});
