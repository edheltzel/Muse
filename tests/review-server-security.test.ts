import { afterEach, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { connect } from "node:net";
import { networkInterfaces, tmpdir } from "node:os";
import { join } from "node:path";

import { version } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/document-review";
import { renderPageFile, renderPages } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/render-page";
import { removeReviewFiles, reviewFile, withLiveReview } from "./support/live-review";

const source = "# Plan\n\nA careful launch.\n";
afterEach(removeReviewFiles);

async function withServer(run: (url: URL, file: string) => Promise<void>): Promise<void> {
  const file = await reviewFile(source, "plan.md");
  await withLiveReview(file, (url) => run(new URL(url), file));
}

function rawRequest(port: string, lines: string[], body = ""): Promise<number> {
  return new Promise((resolve, reject) => {
    const socket = connect(Number(port), "127.0.0.1");
    let data = "";
    socket.on("connect", () => socket.write([...lines, "Connection: close", `Content-Length: ${body.length}`, "", body].join("\r\n")));
    socket.on("data", (chunk) => { data += chunk; });
    socket.on("end", () => resolve(Number(data.match(/^HTTP\/1\.1 (\d+)/)?.[1])));
    socket.on("error", reject);
  });
}

const done = JSON.stringify({ action: "done", message: "", version: version(source) });

describe("the review server is reachable only by its own page", () => {
  test("listens on loopback only", async () => {
    await withServer(async (url) => {
      const outside = Object.values(networkInterfaces()).flat().find((address) => address?.family === "IPv4" && !address.internal);
      if (outside) await expect(fetch(`http://${outside.address}:${url.port}${url.pathname}`, { signal: AbortSignal.timeout(500) })).rejects.toThrow();
    });
  }, 25000);

  test("refuses reads and writes with another Host", async () => {
    await withServer(async (url, file) => {
      for (const host of ["rebind.example.com", `rebind.example.com:${url.port}`, "127.0.0.1:1", `localhost:${url.port}`]) {
        expect(await rawRequest(url.port, [`GET ${url.pathname} HTTP/1.1`, `Host: ${host}`])).toBe(404);
        expect(await rawRequest(url.port, [`POST ${url.pathname} HTTP/1.1`, `Host: ${host}`, `Origin: ${url.origin}`, "Content-Type: application/json"], done)).toBe(404);
      }
      expect(await rawRequest(url.port, [`GET ${url.pathname} HTTP/1.1`, `Host: ${url.host}`])).toBe(200);
      expect(await readFile(file, "utf8")).toBe(source);
    });
  }, 25000);

  test("refuses other paths", async () => {
    await withServer(async (url) => {
      for (const path of ["/", "/review/", "/plan.md", `${url.pathname}/x`, "/design/patterns/tokens.css"]) expect((await fetch(new URL(path, url))).status).toBe(404);
    });
  }, 25000);

  test("refuses writes without its own Origin or without JSON", async () => {
    await withServer(async (url, file) => {
      const cases: Record<string, string>[] = [
        { "Content-Type": "application/json" },
        { "Content-Type": "application/json", Origin: "https://evil.example" },
        { "Content-Type": "application/json", Origin: "null" },
        { "Content-Type": "application/json", Origin: `http://127.0.0.1:${Number(url.port) + 1}` },
        { "Content-Type": "text/plain", Origin: url.origin },
        { Origin: url.origin },
      ];
      for (const headers of cases) expect([headers, (await fetch(url, { method: "POST", headers, body: done })).status]).toEqual([headers, 403]);
      expect((await fetch(url, { method: "PUT", headers: { "Content-Type": "application/json", Origin: url.origin }, body: done })).status).toBe(403);
      expect(await readFile(file, "utf8")).toBe(source);
    });
  }, 25000);

  test("sends the frame and referrer headers on every response it writes", async () => {
    await withServer(async (url) => {
      const post = (body: string) => fetch(url, { method: "POST", headers: { "Content-Type": "application/json", Origin: url.origin }, body });
      const responses: [Response, number][] = [
        [await fetch(url), 200],
        [await fetch(new URL("/missing", url)), 404],
        [await fetch(url, { method: "POST", body: "{}" }), 403],
        [await post("not json"), 400],
        [await post(JSON.stringify({ action: "comment", message: "x", version: "old" })), 409],
        [await post(JSON.stringify({ action: "comment", message: "x", version: version(source) })), 200],
      ];
      for (const [response, status] of responses) {
        expect([status, response.status, response.headers.get("x-frame-options"), response.headers.get("referrer-policy")]).toEqual([status, status, "DENY", "no-referrer"]);
      }
    });
  }, 25000);

  test("refuses a body over 64 KB and stores nothing from it", async () => {
    await withServer(async (url, file) => {
      const post = (size: number) => {
        const empty = JSON.stringify({ action: "comment", message: "", version: version(source) });
        const body = JSON.stringify({ action: "comment", message: "a".repeat(size - empty.length), version: version(source) });
        return fetch(url, { method: "POST", headers: { "Content-Type": "application/json", Origin: url.origin }, body });
      };
      expect((await post(65_537)).status).toBe(413);
      expect(await readFile(file, "utf8")).toBe(source);
      expect((await post(65_536)).status).toBe(200);
    });
  }, 25000);
});

describe("normal renders never write through a symbolic link", () => {
  for (const [kind, source] of [["a page", "# Title\n\nText.\n"], ["a parse-error page", "<Ask>\n"]] as const) {
    for (const link of ["dist", "dist/index.html", "dist/static-export.html", ...(kind === "a page" ? ["dist/design", "dist/design/muse.css"] : [])]) {
      test(`${kind} refuses a symlinked ${link}`, async () => {
        const root = await mkdtemp(join(tmpdir(), "muse-symlink-"));
        try {
          const planDir = join(root, "plan");
          const outside = join(root, "outside");
          await mkdir(planDir);
          await writeFile(join(planDir, "plan.mdx"), source);
          const isFile = /\.[a-z0-9]+$/.test(link);
          if (isFile) await writeFile(outside, "untouched");
          else await mkdir(outside);
          await mkdir(join(planDir, link, ".."), { recursive: true });
          await symlink(outside, join(planDir, link));
          await expect(renderPageFile(planDir)).rejects.toThrow(/symbolic link/);
          if (isFile) expect(await readFile(outside, "utf8")).toBe("untouched");
          else expect(await readdir(outside)).toEqual([]);
        } finally {
          await rm(root, { recursive: true, force: true });
        }
      });
    }
  }

  for (const link of ["dist", "dist/component-explorer.html"]) {
    test(`the component explorer refuses a symlinked ${link}`, async () => {
      const root = await mkdtemp(join(tmpdir(), "muse-symlink-"));
      try {
        const outside = join(root, "outside");
        await mkdir(outside);
        if (link === "dist") {
          await symlink(outside, join(root, link));
        } else {
          await mkdir(join(root, "dist"));
          await writeFile(join(outside, "target.html"), "keep");
          await symlink(join(outside, "target.html"), join(root, link));
        }
        const child = Bun.spawn([process.execPath, join(import.meta.dir, "../scripts/component-explorer.ts"), "render", join(root, "dist")], { stdout: "pipe", stderr: "pipe" });
        expect(await child.exited).not.toBe(0);
        expect(await new Response(child.stderr).text()).toContain("symbolic link");
        expect(await readdir(outside)).toEqual(link === "dist" ? [] : ["target.html"]);
        if (link !== "dist") expect(await readFile(join(outside, "target.html"), "utf8")).toBe("keep");
      } finally {
        await rm(root, { recursive: true, force: true });
      }
    });
  }

  test("a single file refuses a symlinked dist beside it", async () => {
    const root = await mkdtemp(join(tmpdir(), "muse-symlink-"));
    try {
      await mkdir(join(root, "plan"));
      await mkdir(join(root, "outside"));
      const file = join(root, "plan", "notes.md");
      await writeFile(file, "# Title\n");
      await symlink(join(root, "outside"), join(root, "plan", "dist"));
      await expect(renderPageFile(file)).rejects.toThrow(/symbolic link/);
      expect(await readdir(join(root, "outside"))).toEqual([]);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});

describe("raw-body components accept only an allowlist of inert HTML", () => {
  const load = async (html: string) => {
    const error = await renderPages({ source: `<Wireframe caption="Raw" html={${JSON.stringify(html)}} />\n`, format: "mdx", path: "raw.mdx" }).catch((caught: unknown) => caught);
    return error instanceof Error ? error.message : "";
  };

  const rejected: Array<[string, string, string]> = [
    ["a script element", "<script>alert(1)</script>", "script"],
    ["an iframe", '<iframe src="https://evil.example"></iframe>', "element 'iframe'"],
    ["an object", '<object data="https://evil.example/x.swf"></object>', "element 'object'"],
    ["an embed", '<embed src="https://evil.example/x">', "element 'embed'"],
    ["a base element", '<base href="https://evil.example/">', "element 'base'"],
    ["a meta refresh", '<meta http-equiv="refresh" content="0;url=https://evil.example">', "element 'meta'"],
    ["a link element", '<link rel="stylesheet" href="https://evil.example/x.css">', "element 'link'"],
    ["a style element", "<style>body{display:none}</style>", "element 'style'"],
    ["a form", '<form action="https://evil.example"><button>Go</button></form>', "element 'form'"],
    ["an svg", '<svg onload="alert(1)"></svg>', "element 'svg'"],
    ["a math element", '<math><mi xlink:href="javascript:alert(1)">x</mi></math>', "element 'math'"],
    ["an event handler", '<img src="x" onerror="alert(1)">', "event handler attribute 'onerror'"],
    ["an srcdoc", '<div srcdoc="<script>1</script>">x</div>', "attribute 'srcdoc'"],
    ["a data- attribute", '<button data-approve>Approve</button>', "attribute 'data-approve'"],
    ["a formaction", '<button formaction="https://evil.example">Go</button>', "attribute 'formaction'"],
    ["a javascript: link", '<a href=" JavaScript:alert(1)">x</a>', "URL scheme 'javascript:'"],
    ["a vbscript: link", '<a href="vbscript:msgbox(1)">x</a>', "URL scheme 'vbscript:'"],
    ["a data:text/html link", '<a href="data:text/html;base64,PHNjcmlwdD4=">x</a>', "URL scheme 'data:'"],
    ["a file: image", '<img src="file:///etc/passwd">', "URL scheme 'file:'"],
    ["an obfuscated scheme", '<a href="java&#x09;script:alert(1)">x</a>', "URL scheme"],
    ["a css url()", '<div style="background:url(https://evil.example/x)">x</div>', "style attribute"],
    ["a css @import", '<div style="@import url(x)">x</div>', "style attribute"],
    ["a css expression", '<div style="width:expression(alert(1))">x</div>', "style attribute"],
    ["a css escape", '<div style="background:\\75rl(https://evil.example)">x</div>', "style attribute"],
    ["a script inside a template", "<template><script>1</script></template>", "script"],
  ];

  for (const [label, body, expected] of rejected) {
    test(`Wireframe rejects ${label}`, async () => {
      const message = await load(body);
      expect(message).toContain("raw.mdx:1:1 <Wireframe>: html");
      expect(message).toContain(expected);
    });
  }

  test("Wireframe accepts inert markup", async () => {
    expect(await load([
      '<div style="display:grid;gap:16px;border:1px solid var(--line)">',
      '<aside><p>Launch</p><h3>Review</h3><button type="button">Start</button></aside>',
      '<section><label><input type="checkbox" checked /> <span>Done</span></label>',
      '<a href="https://example.com/x">link</a> <a href="#top">top</a> <a href="mailto:a@b.co">mail</a> <a href="/rel">rel</a>',
      '<img src="data:image/png;base64,AAAA" alt="pixel"><table><tr><td colspan="2">cell</td></tr></table></section></div>',
    ].join("\n"))).toBe("");
  });
});

test("a wireframe cannot paint over the page around it", async () => {
  const css = await readFile(join(import.meta.dir, "../plugins/Muse/design/muse.css"), "utf8");
  const rule = css.match(/\.muse-wireframe\s*\{([^}]*)\}/)?.[1] ?? "";
  expect(rule).toMatch(/contain:\s*paint/);
});

describe("CI and quickstart contract", () => {
  const repoRoot = join(import.meta.dir, "..");

  test("CI installs the managed Chrome the browser suite needs, and the suite only skips outside CI", async () => {
    const workflow = await readFile(join(repoRoot, ".github", "workflows", "check.yml"), "utf8");
    expect(workflow).toContain("puppeteer browsers install chrome");
    const suite = await readFile(join(import.meta.dir, "render-page.test.ts"), "utf8");
    expect(suite).toContain("skipIf(!chromeAvailable && !process.env.CI)");
  });

  test("the README tells users that the explorer prints its address", async () => {
    const readme = await readFile(join(import.meta.dir, "..", "README.md"), "utf8");
    expect(readme).toContain("vp run component-explorer:serve");
    expect(readme).toMatch(/`serve` prints a private address/);
  });
});
