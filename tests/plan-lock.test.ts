import { describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import * as fs from "node:fs/promises";
import { mkdir, mkdtemp, readFile, readlink, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { acquirePlanLock, tryUnixFlockForTesting } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/plan-lock.ts";

const repoRoot = join(import.meta.dir, "..");

async function withPlanDir(run: (planDir: string) => Promise<void>): Promise<void> {
  const planDir = await fs.realpath(await mkdtemp(join(tmpdir(), "muse-plan-lock-")));
  try {
    await run(planDir);
  } finally {
    await rm(planDir, { recursive: true, force: true });
  }
}

describe("review lock", () => {
  test("locks the canonical plan directory despite legacy lock-file replacement", async () => {
    await withPlanDir(async (planDir) => {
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
    await withPlanDir(async (planDir) => {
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
    await withPlanDir(async (planDir) => {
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

  test("serializes both directions across the exact parent lock protocol", async () => {
    if (process.platform === "win32") return;
    await withPlanDir(async (planDir) => {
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
    await withPlanDir(async (planDir) => {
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
    await withPlanDir(async (planDir) => {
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
    await withPlanDir(async (planDir) => {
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
    await withPlanDir(async (planDir) => {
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
    await withPlanDir(async (planDir) => {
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

    await withPlanDir(async (planDir) => {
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

    await withPlanDir(async (originalDir) => {
      await withPlanDir(async (replacementDir) => {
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
      join(repoRoot, "plugins", "Muse", "skills", "do-muse", "tools", "interactive-plan", "plan-lock.ts"),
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
});
