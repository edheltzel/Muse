import { describe, expect, test } from "bun:test";
import {
  access,
  chmod,
  cp,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";

const repoRoot = join(import.meta.dir, "..");

async function readJson(path: string): Promise<Record<string, any>> {
  return JSON.parse(await readFile(join(repoRoot, path), "utf8"));
}

async function run(
  command: string[],
  options: { cwd?: string; env?: Record<string, string | undefined> } = {},
) {
  const process = Bun.spawn({
    cmd: command,
    cwd: options.cwd ?? repoRoot,
    env: options.env ?? Bun.env,
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(process.stdout).text(),
    new Response(process.stderr).text(),
    process.exited,
  ]);
  return { stdout, stderr, exitCode };
}

describe("coding-agent packaging", () => {
  test("keeps plugin identities and versions synchronized", async () => {
    const [pkg, omp, claude, codex, marketplace, codexMarketplace] = await Promise.all([
      readJson("package.json"),
      readJson("plugins/Muse/plugin.json"),
      readJson("plugins/Muse/.claude-plugin/plugin.json"),
      readJson("plugins/Muse/.codex-plugin/plugin.json"),
      readJson(".claude-plugin/marketplace.json"),
      readJson(".agents/plugins/marketplace.json"),
    ]);

    expect(pkg.name).toBe("muse");
    expect(omp.name).toBe("muse");
    expect(claude.name).toBe("muse");
    expect(codex.name).toBe("muse");
    expect(codex.interface.displayName).toBe("muse");
    expect(codexMarketplace.interface.displayName).toBe("muse");
    expect(marketplace.plugins[0].name).toBe("muse");
    expect([
      omp.version,
      claude.version,
      codex.version,
      marketplace.metadata.version,
      marketplace.plugins[0].version,
    ]).toEqual([pkg.version, pkg.version, pkg.version, pkg.version, pkg.version]);
  });

  test("exposes the canonical skill to OMP, Pi, Claude Code, and Codex", async () => {
    const [pkg, codex, marketplace, codexMarketplace, skill, codexMetadata] = await Promise.all([
      readJson("package.json"),
      readJson("plugins/Muse/.codex-plugin/plugin.json"),
      readJson(".claude-plugin/marketplace.json"),
      readJson(".agents/plugins/marketplace.json"),
      readFile(join(repoRoot, "plugins/Muse/skills/do-muse/SKILL.md"), "utf8"),
      readFile(join(repoRoot, "plugins/Muse/skills/do-muse/agents/openai.yaml"), "utf8"),
    ]);

    expect(pkg.pi.skills).toEqual(["./plugins/Muse"]);
    expect(pkg.pi.prompts).toEqual(["./plugins/Muse/commands"]);
    expect(marketplace.plugins[0].source).toBe("./plugins/Muse");
    expect(codexMarketplace.plugins[0]).toMatchObject({
      name: "muse",
      source: { source: "local", path: "./plugins/Muse" },
      policy: { installation: "AVAILABLE", authentication: "ON_INSTALL" },
    });
    expect(codex.skills).toBe("./skills/");
    expect(skill).toMatch(/^name: do-muse$/m);
    expect(codexMetadata).toContain('display_name: "do-muse"');
    expect(codexMetadata).toContain("Use do-muse to");
    expect(codexMetadata).not.toContain("$Muse");
  });

  test("command templates load the do-muse skill by name", async () => {
    const commandDir = join(repoRoot, "plugins/Muse/commands");
    const files = (await readdir(commandDir)).filter((name) => name.endsWith(".md")).sort();
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const text = await readFile(join(commandDir, file), "utf8");
      expect(text).not.toContain("Load the Muse skill");
      expect(text).not.toContain("Follow the Muse skill workflow");
    }
  });

  test("centralizes native invocation syntax behind one lowercase cross-host request", async () => {
    const [invocation, readme, skill, openclawGuide, codexGuide, piGuide, empryoGuide] =
      await Promise.all([
          readFile(join(repoRoot, "plugins/Muse/skills/do-muse/references/invocation.md"), "utf8"),
          readFile(join(repoRoot, "README.md"), "utf8"),
          readFile(join(repoRoot, "plugins/Muse/skills/do-muse/SKILL.md"), "utf8"),
          readFile(join(repoRoot, "configs/openclaw/AGENTS.md"), "utf8"),
          readFile(join(repoRoot, "configs/codex/AGENTS.md"), "utf8"),
          readFile(join(repoRoot, "configs/pi/AGENTS.md"), "utf8"),
        readFile(join(repoRoot, "configs/empryo/AGENTS.md"), "utf8"),
        ]);

    expect(invocation).toContain("Use do-muse to <visualize, review, explain, or plan this work>.");
    expect(invocation).toContain("/muse:do-muse <request>");
    expect(invocation).toContain("/skill:do-muse <request>");
    expect(invocation).toContain("$do-muse <request>");
    expect(invocation).toContain("| Empryo | none |");
      expect(invocation).toMatch(/forced by host grammar/i);

      for (const surface of [readme, skill, openclawGuide, codexGuide, piGuide, empryoGuide]) {
        expect(surface).toContain("Use do-muse to");
        expect(surface).not.toMatch(/\/muse:do-muse|\/skill:do-muse|\$do-muse|\$Muse/);
      expect(surface).not.toContain("/skill:muse");
    }
  });

  test("ships an up-to-date self-contained interactive runtime", async () => {
    const runtimeEntry = join(
      repoRoot,
      "plugins/Muse/skills/do-muse/tools/interactive-plan/runtime-entry.ts",
    );
    const runtimePath = join(
      repoRoot,
      "plugins/Muse/skills/do-muse/tools/interactive-plan/runtime.mjs",
    );
    const build = await Bun.build({
      entrypoints: [runtimeEntry],
      target: "bun",
      format: "esm",
      minify: true,
    });
    expect(build.success).toBe(true);
    expect(await readFile(runtimePath, "utf8")).toBe(await build.outputs[0].text());

    const fixtureRoot = await mkdtemp(join(tmpdir(), "muse-plugin-cache-"));
    try {
      const pluginCopy = join(fixtureRoot, "cache", "muse");
      const planCopy = join(fixtureRoot, "consumer", "plan");
      await mkdir(dirname(pluginCopy), { recursive: true });
      await mkdir(dirname(planCopy), { recursive: true });
      await cp(join(repoRoot, "plugins", "Muse"), pluginCopy, { recursive: true });
      await cp(join(repoRoot, "tests", "fixtures", "interactive-plans", "minimal-plan"), planCopy, {
        recursive: true,
      });

      const result = await run(
        [
          process.execPath,
          "--no-install",
          join(pluginCopy, "skills", "do-muse", "tools", "interactive-plan", "runtime.mjs"),
          "render",
          planCopy,
        ],
        { cwd: join(fixtureRoot, "consumer") },
      );

      expect(result.exitCode).toBe(0);
      expect(result.stderr).toBe("");
      expect(await readFile(join(planCopy, "dist", "index.html"), "utf8")).toContain(
        "<!doctype html>",
      );
    } finally {
      await rm(fixtureRoot, { recursive: true, force: true });
    }
  });

  test("Pi installer delegates idempotently and quarantines shadow copies", async () => {
    const fixtureRoot = await mkdtemp(join(tmpdir(), "muse-pi-installer-"));
    try {
      const home = join(fixtureRoot, "home");
      const agentDir = join(home, ".pi", "agent");
      const fakeBin = join(fixtureRoot, "bin");
      const installLog = join(fixtureRoot, "pi-install.log");
      const fakePi = join(fakeBin, "pi");
      await mkdir(join(agentDir, "skills", "Muse"), { recursive: true });
      await mkdir(join(agentDir, "prompts"), { recursive: true });
      await mkdir(fakeBin, { recursive: true });
      await writeFile(join(agentDir, "skills", "Muse", "SKILL.md"), "stale skill\n");
      await writeFile(join(agentDir, "prompts", "diff-review.md"), "stale prompt\n");
      await writeFile(fakePi, '#!/bin/sh\nprintf "%s\\n" "$*" >> "$PI_TEST_LOG"\n');
      await chmod(fakePi, 0o755);

      const env = {
        ...Bun.env,
        HOME: home,
        PI_CODING_AGENT_DIR: agentDir,
        PI_TEST_LOG: installLog,
        PATH: `${fakeBin}:${Bun.env.PATH ?? ""}`,
      };
      const first = await run(["bash", join(repoRoot, "install-pi.sh")], { env });
      expect(first.exitCode).toBe(0);
      expect(first.stdout).toMatch(/Quarantined legacy manual copies/);
      await expect(access(join(agentDir, "skills", "Muse"))).rejects.toThrow();
      await expect(access(join(agentDir, "prompts", "diff-review.md"))).rejects.toThrow();

      const backups = (await readdir(agentDir)).filter((name) =>
        name.startsWith("muse-legacy-backup-"),
      );
      expect(backups).toHaveLength(1);
      expect(await readFile(join(agentDir, backups[0], "skills", "Muse", "SKILL.md"), "utf8")).toBe(
        "stale skill\n",
      );
      expect(await readFile(join(agentDir, backups[0], "prompts", "diff-review.md"), "utf8")).toBe(
        "stale prompt\n",
      );

      const second = await run(["bash", join(repoRoot, "install-pi.sh")], { env });
      expect(second.exitCode).toBe(0);
      expect(
        (await readdir(agentDir)).filter((name) => name.startsWith("muse-legacy-backup-")),
      ).toEqual(backups);
      expect((await readFile(installLog, "utf8")).trim().split("\n")).toEqual([
        `install ${repoRoot}`,
        `install ${repoRoot}`,
      ]);
    } finally {
      await rm(fixtureRoot, { recursive: true, force: true });
    }
  });

  test("is installable as a GAP utility that reaches Empryo", async () => {
    const [manifest, guide, agents] = await Promise.all([
      readFile(join(repoRoot, "gap-utility.toml"), "utf8"),
      readFile(join(repoRoot, "configs/empryo/AGENTS.md"), "utf8"),
      readFile(join(repoRoot, "AGENTS.md"), "utf8"),
    ]);

    expect(manifest).toContain('schema = "1"');
    expect(manifest).toContain('skills = ["do-muse"]');
    expect(guide).toContain("gap add edheltzel/Muse");
    expect(guide).toContain("~/.agents/skills/do-muse");
    expect(guide).toContain("~/.empryo/bin/empryo");
    expect(agents).toContain("configs/empryo/AGENTS.md");
  });

  test("documents current Codex skill locations without legacy copy paths", async () => {
    const [readme, codexGuide] = await Promise.all([
      readFile(join(repoRoot, "README.md"), "utf8"),
      readFile(join(repoRoot, "configs/codex/AGENTS.md"), "utf8"),
    ]);

    expect(readme).toContain("codex plugin marketplace add edheltzel/Muse");
    expect(readme).toContain("codex plugin add muse@muse-marketplace");
    expect(readme).toContain("~/.agents/skills");
    expect(codexGuide).toContain("~/.agents/skills/do-muse");
    expect(readme).not.toContain("mkdir -p ~/.codex/skills ~/.codex/prompts");
    expect(codexGuide).not.toContain("copy the skill to `~/.codex/skills/Muse`");
  });

  test("the skill folder alone is a working install", async () => {
    const root = await mkdtemp(join(tmpdir(), "muse-skill-only-"));
    try {
      const skill = join(root, "skills/do-muse");
      await cp(join(repoRoot, "plugins/Muse/skills/do-muse"), skill, { recursive: true });
      const muse = (...args: string[]) => run([process.execPath, "--no-install", join(skill, "tools/interactive-plan/runtime.mjs"), ...args], { cwd: root });
      const recipe = await muse("recipe", "generate-visual-plan");
      expect(`${recipe.stdout.trimEnd()}\n`).toBe(await readFile(join(repoRoot, "plugins/Muse/commands/generate-visual-plan.md"), "utf8"));
      await writeFile(join(root, "plan.mdx"), recipe.stdout.match(/^```mdx\n([\s\S]*?)^```$/m)![1]);
      expect(await muse("render", "plan.mdx")).toMatchObject({ exitCode: 0, stderr: "" });
      expect(await readFile(join(root, "dist/static-export.html"), "utf8")).toContain("--page:");
      expect(await readFile(join(root, "dist/design/patterns/document.css"), "utf8")).toContain(".doc");
      await cp(join(skill, "templates/slide-deck.html"), join(root, "deck.html"));
      expect(await muse("inline", "deck.html")).toMatchObject({ exitCode: 0, stderr: "" });
      expect((await muse("part", "Ask")).stdout).toContain("# Ask");
      expect((await muse("part")).stdout).toContain("Wireframe");
      expect((await muse("recipe", "../DESIGN")).stderr).toContain("There is no recipe");
      expect((await muse("doctor")).stdout).toMatch(/ok +runtime: Muse \d/);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  }, 30000);

  test("ships DESIGN.md as the Muse default and resolves project then home then shipped", async () => {
    const { loadDesignColors, parseDesignColors, resolveDesignMdPath } = await import(
      "../plugins/Muse/skills/do-muse/tools/interactive-plan/design.ts"
    );
    const design = await readFile(join(repoRoot, "plugins/Muse/DESIGN.md"), "utf8");
    const skill = await readFile(join(repoRoot, "plugins/Muse/skills/do-muse/SKILL.md"), "utf8");

    expect(design).toContain("name: Muse default (Poncho)");
    expect(design).toContain("Inter Tight");
    expect(design).toContain("JetBrains Mono");
    expect(design).toContain("design/DESIGN.md");
    expect(skill).toContain("plugins/Muse/DESIGN.md");
    expect(skill).toContain("~/.agents/DESIGN.md");
    expect(skill).toContain("Never auto-create `~/.agents/DESIGN.md`");
    expect((await loadDesignColors({ cwd: repoRoot, home: "/tmp/missing-muse-home" })).primary).toBe("#e94e1b");
    expect(parseDesignColors(design).primary).toBe("#e94e1b");
    expect(await resolveDesignMdPath({ cwd: repoRoot, home: "/tmp/missing-muse-home" })).toBeUndefined();

    const fixtureRoot = await mkdtemp(join(tmpdir(), "muse-design-"));
    try {
      const project = join(fixtureRoot, "project");
      const home = join(fixtureRoot, "home");
      await mkdir(join(home, ".agents"), { recursive: true });
      await mkdir(project, { recursive: true });
      await writeFile(join(home, ".agents", "DESIGN.md"), "global\n");
      expect(await resolveDesignMdPath({ cwd: project, home })).toBe(join(home, ".agents", "DESIGN.md"));
      await writeFile(join(project, "DESIGN.md"), "project\n");
      expect(await resolveDesignMdPath({ cwd: project, home })).toBe(join(project, "DESIGN.md"));
    } finally {
      await rm(fixtureRoot, { recursive: true, force: true });
    }
  });

  test("instructions route review through Muse, follow DESIGN.md and name real paths", async () => {
    const pluginRoot = join(repoRoot, "plugins/Muse");
    const offenders: string[] = [];
    for await (const file of new Bun.Glob("**/*.{md,html,ts,tsx,json,sh,css}").scan(pluginRoot)) {
      if (file.startsWith("vendor/")) continue;
      const match = (await readFile(join(pluginRoot, file), "utf8")).match(/plannotator|vary fonts|red\/green/i);
      if (match) offenders.push(`${file}: ${match[0]}`);
    }
    expect(offenders).toEqual([]);

    const skill = await readFile(join(pluginRoot, "skills/do-muse/SKILL.md"), "utf8");
    expect(skill.split("\n").length).toBeLessThan(200);
    const files = (await Array.fromAsync(new Bun.Glob("**/*").scan(join(pluginRoot, "skills/do-muse")))).filter((file) => !file.startsWith("tools/"));
    expect(files.filter((file) => file.endsWith(".html"))).toEqual(["templates/slide-deck.html"]);
    const instructions = [...files.filter((file) => file.endsWith(".md")).map((file) => join(pluginRoot, "skills/do-muse", file)),
      ...(await readdir(join(pluginRoot, "commands"))).map((file) => join(pluginRoot, "commands", file)),
      ...(await Array.fromAsync(new Bun.Glob("configs/**/*.{md,mdc}").scan(repoRoot))).map((file) => join(repoRoot, file)), join(repoRoot, "README.md"), join(repoRoot, "AGENTS.md")];
    for (const file of instructions) {
      expect(`${file}: ${(await readFile(file, "utf8")).match(/css-patterns|responsive-nav|(?:architecture|data-table|mermaid-flowchart)\.html/)?.[0]}`).toBe(`${file}: undefined`);
    }
    for (const [, path] of skill.matchAll(/`\.\/((?:references|templates)\/[^`]+)`/g)) await access(join(pluginRoot, "skills/do-muse", path));
    const sharePaths = skill.match(/[^\s`]*share\.sh/g) ?? [];
    expect(sharePaths.length).toBeGreaterThan(0);
    for (const path of sharePaths) expect(path).toEndWith("skills/do-muse/scripts/share.sh");
    await access(join(pluginRoot, "skills/do-muse/scripts/share.sh"));
  });
});
