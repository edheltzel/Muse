import { describe, expect, test } from "bun:test";
import { cp, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { loadPlanFolder } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/mdx-loader.ts";
import { servePlan } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/server.ts";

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
        body: JSON.stringify({}),
      });
      expect(response.status).not.toBe(403);
    });
  });
});

describe("raw-body components reject active content", () => {
  for (const type of ["Wireframe", "StateGallery"]) {
    test(`${type} rejects script tags`, async () => {
      const message = await loadError(`<${type} id="raw"><script>alert(1)</script></${type}>\n`);
      expect(message).toContain(`${type} 'raw'`);
    });

    test(`${type} rejects event handler attributes`, async () => {
      const message = await loadError(`<${type} id="raw"><img src="x" onerror="alert(1)"></${type}>\n`);
      expect(message).toContain("event handler attribute 'onerror'");
    });

    test(`${type} rejects javascript: URLs`, async () => {
      const message = await loadError(`<${type} id="raw"><a href=" JavaScript:alert(1)">x</a></${type}>\n`);
      expect(message).toContain("javascript: URL");
    });
  }
});
