import { mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const runtime = join(import.meta.dir, "../../plugins/Muse/muse");

/** A home folder of its own, so a test never meets the real background server. */
export async function withHome(run: (home: Home) => Promise<void>, extra: Record<string, string> = {}): Promise<void> {
  const dir = await realpath(await mkdtemp(join(tmpdir(), "muse-home-")));
  const env = { ...process.env, HOME: dir, USERPROFILE: dir, ...extra };
  const start = (...args: string[]) => Bun.spawn([process.execPath, runtime, ...args], { env, cwd: dir, stdout: "pipe", stderr: "pipe" });
  const muse = async (...args: string[]) => {
    const child = start(...args);
    const [out, err, code] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited]);
    return { out: out.trim(), err: err.trim(), code, json: () => JSON.parse(out) };
  };
  const write = async (name: string, text: string) => {
    await writeFile(join(dir, name), text);
    return join(dir, name);
  };
  try {
    await run({ dir, record: join(dir, ".muse", "server.json"), start, muse, write });
  } finally {
    await muse("stop");
    await rm(dir, { recursive: true, force: true });
  }
}

export interface Home {
  dir: string;
  record: string;
  start(...args: string[]): Bun.Subprocess<"ignore", "pipe", "pipe">;
  muse(...args: string[]): Promise<{ out: string; err: string; code: number; json(): any }>;
  write(name: string, text: string): Promise<string>;
}
