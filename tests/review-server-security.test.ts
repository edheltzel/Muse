import { describe, expect, test } from "bun:test";
import { connect } from "node:net";
import { cp, mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { loadPlanFolder } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/mdx-loader.ts";
import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";
import { renderBlock } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/components.ts";
import { renderPlanFolder, renderPlanHtml } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/render.ts";
import { requireMutationRequest, servePlan, servePlanPreferringPort } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/server.ts";
import { startServerProcess, type LifecycleProcess } from "./support/process-lifecycle.ts";

const fixtures = join(import.meta.dir, "fixtures", "interactive-plans");

async function withServer<T>(run: (server: Awaited<ReturnType<typeof servePlan>>) => Promise<T>): Promise<T> {
  const planDir = await mkdtemp(join(tmpdir(), "muse-security-"));
  await cp(join(fixtures, "minimal-plan"), planDir, { recursive: true });
  const server = await servePlan(planDir, 0);
  try {
    return await run(server);
  } finally {
    await server.stop(true);
    await rm(planDir, { recursive: true, force: true });
  }
}

async function loadError(plan: string): Promise<string> {
  const planDir = await mkdtemp(join(tmpdir(), "muse-security-plan-"));
  try {
    await writeFile(join(planDir, "plan.mdx"), plan);
    await writeFile(join(planDir, "canvas.mdx"), "");
    await loadPlanFolder(planDir);
    return "";
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  } finally {
    await rm(planDir, { recursive: true, force: true });
  }
}

describe("review server network exposure", () => {
  test("binds to the loopback interface only", async () => {
    await withServer(async (server) => {
      expect(server.hostname).toBe("127.0.0.1");
    });
  });

  test("rejects a state-changing request with no Origin header", async () => {
    await withServer(async (server) => {
      const response = await fetch(`http://127.0.0.1:${server.port}/api/state`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({}),
      });
      expect(response.status).toBe(403);
    });
  });

  test("rejects a state-changing request from a foreign Origin", async () => {
    await withServer(async (server) => {
      const response = await fetch(`http://127.0.0.1:${server.port}/api/state`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: "http://evil.example" },
        body: JSON.stringify({}),
      });
      expect(response.status).toBe(403);
    });
  });

  test("accepts a state-changing request from the server's own Origin", async () => {
    await withServer(async (server) => {
      const response = await fetch(`http://127.0.0.1:${server.port}/api/state`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: `http://127.0.0.1:${server.port}` },
        body: JSON.stringify({ answers: { ownOrigin: "persisted" } }),
      });
      expect(response.status).toBe(200);
      const persisted = await (await fetch(`http://127.0.0.1:${server.port}/plan-state.json`)).json() as { answers: Record<string, unknown> };
      expect(persisted.answers.ownOrigin).toBe("persisted");
    });
  });

  test("accepts a same-origin mutation on the default HTTP port", () => {
    const request = new Request("http://127.0.0.1/api/state", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://127.0.0.1" },
    });
    expect(() => requireMutationRequest(request, new URL(request.url), 80)).not.toThrow();
  });

  test("rejects a same-origin mutation whose effective port differs from the server port", () => {
    const request = new Request("http://127.0.0.1/api/state", {
      method: "POST",
      headers: { "content-type": "application/json", origin: "http://127.0.0.1" },
    });
    expect(() => requireMutationRequest(request, new URL(request.url), 7374)).toThrow();
  });
});

function rawGet(port: number, path: string, host: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const socket = connect(port, "127.0.0.1");
    let received = "";
    socket.on("connect", () => socket.write(`GET ${path} HTTP/1.1\r\nHost: ${host}\r\nConnection: close\r\n\r\n`));
    socket.on("data", (chunk) => {
      received += chunk.toString();
      const status = received.match(/^HTTP\/1\.[01] (\d{3})/)?.[1];
      if (status) {
        socket.destroy();
        resolve(Number(status));
      }
    });
    socket.on("error", reject);
    socket.on("close", () => reject(new Error(`No HTTP status in response: ${received.slice(0, 80)}`)));
  });
}

describe("review server host validation (DNS rebinding)", () => {
  const reads = [
    "/", "/index.html", "/static-export.html", "/plan-state.json", "/comments.json", "/agent-handoff.json", "/agent-handoff.md",
    "/api/wait?since=x", "/api/events", "/design/patterns/tokens.css", "/assets/inter-tight-latin-400-normal.woff2", "/missing",
  ];

  test("refuses every write route when the Host header is not loopback", async () => {
    await withServer(async (server) => {
      const base = `http://127.0.0.1:${server.port}`;
      for (const path of ["/api/state", "/api/comments", "/api/approve"]) {
        for (const host of ["rebind.example.com", `rebind.example.com:${server.port}`, "127.0.0.1:1"]) {
          const response = await fetch(base + path, {
            method: "POST",
            headers: { host, origin: base, "content-type": "application/json" },
            body: "{}",
          });
          expect([path, response.status, await response.text()]).toEqual([path, 403, "Foreign host"]);
        }
      }
    });
  });

  test("refuses every read route when the Host header is not loopback", async () => {
    await withServer(async (server) => {
      for (const path of reads) {
        expect(await rawGet(server.port!, path, "rebind.example.com")).toBe(403);
        expect(await rawGet(server.port!, path, `rebind.example.com:${server.port}`)).toBe(403);
        expect(await rawGet(server.port!, path, "127.0.0.1:1")).toBe(403);
      }
      expect(await rawGet(server.port!, "/api/events", "rebind.example.com")).toBe(403);
    });
  });

  test("serves reads when the Host header is the loopback authority", async () => {
    await withServer(async (server) => {
      for (const host of [`127.0.0.1:${server.port}`, `localhost:${server.port}`]) {
        expect(await rawGet(server.port!, "/", host)).toBe(200);
        expect(await rawGet(server.port!, "/plan-state.json", host)).toBe(200);
      }
    });
  });
});

describe("review server response limits", () => {
  test("sends the frame and referrer headers on pages, data, streams and errors", async () => {
    await withServer(async (server) => {
      const base = `http://127.0.0.1:${server.port}`;
      const requests: Array<[string, RequestInit, number]> = [
        ["/", {}, 200],
        ["/static-export.html", {}, 200],
        ["/plan-state.json", {}, 200],
        ["/design/patterns/tokens.css", {}, 200],
        ["/assets/inter-tight-latin-400-normal.woff2", {}, 200],
        ["/api/events", {}, 200],
        ["/missing", {}, 404],
        ["/api/state", { method: "POST" }, 403],
      ];
      for (const [path, init, status] of requests) {
        const abort = new AbortController();
        const response = await fetch(base + path, { ...init, signal: abort.signal });
        expect([path, response.status, response.headers.get("x-frame-options"), response.headers.get("referrer-policy")]).toEqual([path, status, "DENY", "no-referrer"]);
        abort.abort();
      }
    });
  });

  test("refuses a body over 64 KB and stores nothing from it", async () => {
    await withServer(async (server) => {
      const base = `http://127.0.0.1:${server.port}`;
      const post = (size: number) => {
        const empty = JSON.stringify({ answers: { big: "" } });
        const body = JSON.stringify({ answers: { big: "a".repeat(size - empty.length) } });
        return fetch(`${base}/api/state`, { method: "POST", headers: { "content-type": "application/json", origin: base }, body });
      };
      expect((await post(65_537)).status).toBe(413);
      const state = await (await fetch(`${base}/plan-state.json`)).json() as { answers: Record<string, unknown> };
      expect(state.answers.big).toBeUndefined();
      expect((await post(65_536)).status).toBe(200);
    });
  });
});

describe("normal renders never write through a symbolic link", () => {
  const plans = {
    interactive: ["minimal-plan", ["dist", "dist/index.html", "dist/static-export.html", "dist/assets", "dist/assets/inter-tight-latin-400-normal.woff2", "dist/assets/notices"]],
    document: [undefined, ["dist", "dist/index.html", "dist/static-export.html", "dist/design", "dist/design/muse.css"]],
  } as const;

  for (const [kind, [fixture, links]] of Object.entries(plans)) {
    for (const link of links) {
      test(`${kind} plan refuses a symlinked ${link}`, async () => {
        const root = await mkdtemp(join(tmpdir(), "muse-symlink-"));
        try {
          const planDir = join(root, "plan");
          const outside = join(root, "outside");
          if (fixture) await cp(join(fixtures, fixture), planDir, { recursive: true });
          else {
            await mkdir(planDir);
            await writeFile(join(planDir, "plan.md"), "# Title\n\nText.\n");
          }
          await rm(join(planDir, "dist"), { recursive: true, force: true });
          const isFile = /\.[a-z0-9]+$/.test(link);
          if (isFile) await writeFile(outside, "untouched");
          else await mkdir(outside);
          await mkdir(join(planDir, link, ".."), { recursive: true });
          await symlink(outside, join(planDir, link));

          await expect(renderPlanFolder(planDir)).rejects.toThrow(/symbolic link/);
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
      await expect(renderPlanFolder(file)).rejects.toThrow(/symbolic link/);
      expect(await readdir(join(root, "outside"))).toEqual([]);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });

  test("a custom manifest dist refuses a symlinked parent folder", async () => {
    const root = await mkdtemp(join(tmpdir(), "muse-symlink-"));
    try {
      const planDir = join(root, "plan");
      await cp(join(fixtures, "minimal-plan"), planDir, { recursive: true });
      await mkdir(join(root, "outside"));
      const manifestPath = join(planDir, "visual-explainer.json");
      const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as Record<string, unknown>;
      await writeFile(manifestPath, JSON.stringify({ ...manifest, dist: "output/site" }));
      await symlink(join(root, "outside"), join(planDir, "output"));
      await expect(renderPlanFolder(planDir)).rejects.toThrow(/symbolic link/);
      expect(await readdir(join(root, "outside"))).toEqual([]);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});

describe("review server port selection", () => {
  test("falls back to a free port when the preferred port is busy", async () => {
    const planDir = await mkdtemp(join(tmpdir(), "muse-port-"));
    await cp(join(fixtures, "minimal-plan"), planDir, { recursive: true });
    const blocker = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response("other service") });
    const server = await servePlanPreferringPort(planDir, blocker.port!);
    try {
      expect(server.port).not.toBe(blocker.port);
      expect((await fetch(`http://127.0.0.1:${server.port}/plan-state.json`)).status).toBe(200);
    } finally {
      await server.stop(true);
      await blocker.stop(true);
      await rm(planDir, { recursive: true, force: true });
    }
  });

  test("the serve command without a port picks a free port and prints a loopback URL that works", async () => {
    const planDir = await mkdtemp(join(tmpdir(), "muse-port-cli-"));
    await cp(join(fixtures, "minimal-plan"), planDir, { recursive: true });
    const script = join(import.meta.dir, "..", "plugins", "Muse", "skills", "do-muse", "tools", "interactive-plan", "server.ts");
    const running = await startServerProcess({
      command: [process.execPath, script, planDir],
      label: "Muse default-port server",
      spawn: (command) => Bun.spawn(command, { stdout: "pipe", stderr: "pipe" }) as unknown as LifecycleProcess,
      parsePort: (output) => output.match(/Muse plan review: http:\/\/127\.0\.0\.1:(\d+)\//)?.[1],
      startupTimeoutMs: 20_000,
      cleanupTimeoutMs: 5_000,
    });
    try {
      expect((await fetch(`http://127.0.0.1:${running.port}/plan-state.json`)).status).toBe(200);
    } finally {
      await running.stop();
      await rm(planDir, { recursive: true, force: true });
    }
  });
});

describe("raw-body components accept only an allowlist of inert HTML", () => {
  const types = ["Wireframe", "StateGallery"];
  const wrap = (type: string, body: string) => `<${type} id="raw">\n${"```"}html\n${body}\n${"```"}\n</${type}>\n`;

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
    ["a data- attribute", '<button data-approve-plan>Approve</button>', "attribute 'data-approve-plan'"],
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

  for (const type of types) {
    for (const [label, body, expected] of rejected) {
      test(`${type} rejects ${label}`, async () => {
        const message = await loadError(wrap(type, body));
        expect(message).toContain(`${type} 'raw'`);
        expect(message).toContain(expected);
      });
    }

    test(`${type} accepts the inert markup used by the component showcase`, async () => {
      const body = [
        '<div style="display:grid;grid-template-columns:1fr 1.2fr;gap:16px;background:linear-gradient(135deg,var(--surface),var(--surface-recessed));border:1px solid var(--border)">',
        '<aside><p class="wf-muted">Launch</p><h3>Review</h3><button class="primary" type="button">Start</button></aside>',
        '<section><label class="ve-ip-check"><input type="checkbox" checked /> <span>Done</span></label>',
        '<a href="https://example.com/x">link</a> <a href="#top">top</a> <a href="mailto:a@b.co">mail</a> <a href="/rel">rel</a>',
        '<img src="data:image/png;base64,AAAA" alt="pixel"><table><tr><td colspan="2">cell</td></tr></table></section></div>',
      ].join("\n");
      expect(await loadError(wrap(type, body))).toBe("");
    });
  }
});

describe("raw previews cannot escape their frame", () => {
  test("the wireframe frame paints and positions its descendants inside itself", async () => {
    const html = await renderPlanHtml(await loadPlanFolder(join(fixtures, "ui-plan-with-canvas")));
    const rule = html.match(/\.ve-ip-wireframe\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(rule).toMatch(/contain:\s*paint/);
  });
});

describe("raw bodies render as balanced markup", () => {
  type Node = DefaultTreeAdapterTypes.Node;
  const elements = (node: Node): DefaultTreeAdapterTypes.Element[] => {
    const own = "tagName" in node ? [node as DefaultTreeAdapterTypes.Element] : [];
    const children = "childNodes" in node ? node.childNodes.flatMap(elements) : [];
    return [...own, ...children];
  };

  for (const type of ["Wireframe", "StateGallery"]) {
    test(`${type} keeps content after an unmatched closing tag inside its frame`, () => {
      const html = renderBlock({
        id: "raw",
        type,
        props: {},
        body: '</div><div id="overlay" style="position:fixed;inset:0">overlay</div>',
      }, { staticMode: false });
      const frame = elements(parseFragment(html)).find((element) => element.attrs.some(({ name, value }) => name === "class" && value.split(" ").includes("ve-ip-wireframe")));
      expect(frame).toBeDefined();
      const inside = elements(frame!).some((element) => element.attrs.some(({ name, value }) => name === "id" && value === "overlay"));
      expect(inside).toBe(true);
    });
  }
});

describe("CI and quickstart contract", () => {
  const repoRoot = join(import.meta.dir, "..");

  test("CI installs the managed Chrome the browser suite needs, and the suite only skips outside CI", async () => {
    const workflow = await readFile(join(repoRoot, ".github", "workflows", "check.yml"), "utf8");
    expect(workflow).toContain("puppeteer browsers install chrome");
    const suite = await readFile(join(import.meta.dir, "interactive-plan-browser.test.ts"), "utf8");
    expect(suite).toContain("skipIf(!chromeAvailable && !process.env.CI)");
  });

  test("the README tells users that the explorer prints its address", async () => {
    const readme = await readFile(join(import.meta.dir, "..", "README.md"), "utf8");
    expect(readme).toContain("vp run component-explorer:serve");
    expect(readme).toMatch(/`serve` prints a private address/);
  });
});
