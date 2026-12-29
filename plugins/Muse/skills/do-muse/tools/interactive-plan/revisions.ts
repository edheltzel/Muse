import { randomUUID } from "node:crypto";
import { link, lstat, mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";

import { acquirePlanLock } from "./plan-lock";
import { isPlainObject } from "./review-layer";

export interface Version {
  number: number;
  savedAt: string;
  author: string;
  summary: string;
  note?: string;
  text: string;
}

export type VersionInfo = Omit<Version, "text">;

const folderOf = (file: string) => join(dirname(file), ".muse-review", basename(file));

async function realFolder(path: string): Promise<void> {
  await mkdir(path, { recursive: true, mode: 0o700 });
  if (!(await lstat(path)).isDirectory()) throw new Error(`${path} must be a plain folder.`);
}

async function numbers(file: string): Promise<number[]> {
  const names = await readdir(folderOf(file)).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return [];
    throw error;
  });
  return names.flatMap((name) => name.match(/^(\d+)\.json$/)?.[1] ?? []).map(Number).sort((a, b) => a - b);
}

export async function readVersion(file: string, number: number): Promise<Version> {
  const known = await numbers(file);
  if (!known.includes(number)) throw new Error(`There is no version ${number} of ${file}.${known.length ? ` The last one is ${known[known.length - 1]}.` : ""}`);
  const value: unknown = JSON.parse(await readFile(join(folderOf(file), number + ".json"), "utf8"));
  if (!isPlainObject(value) || typeof value.text !== "string") throw new Error(`Version ${number} of ${file} is damaged.`);
  return { ...(value as unknown as Version), number };
}

export async function listVersions(file: string): Promise<VersionInfo[]> {
  return Promise.all((await numbers(file)).map(async (number) => {
    const { text: _, ...info } = await readVersion(file, number);
    return info;
  }));
}

/** Adds a version. Nothing here replaces or removes one. */
export async function saveVersion(file: string, text: string, info: { author: string; summary: string; note?: string }): Promise<VersionInfo> {
  const folder = folderOf(file);
  await realFolder(dirname(folder));
  await realFolder(folder);
  // Versions are local working copies. The project's history is git.
  await writeFile(join(dirname(folder), ".gitignore"), "*\n", { flag: "wx" }).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "EEXIST") throw error;
  });
  const saved = { savedAt: new Date().toISOString(), author: info.author, summary: info.summary, ...(info.note ? { note: info.note } : {}) };
  const temp = join(folder, `.${randomUUID()}`);
  try {
    await writeFile(temp, JSON.stringify({ ...saved, text }), { flag: "wx", mode: 0o600 });
    for (let number = ((await numbers(file)).at(-1) ?? 0) + 1; ; number += 1) {
      try {
        // A link fails when the number is taken, so two writers never share one.
        await link(temp, join(folder, number + ".json"));
        return { number, ...saved };
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      }
    }
  } finally {
    await rm(temp, { force: true });
  }
}

/** Puts an old version back as the newest one. What is there now is saved first. */
export async function restoreVersion(file: string, number: number, author: string, beforeWrite?: () => Promise<void>): Promise<{ saved: VersionInfo; restored: VersionInfo }> {
  const { text } = await readVersion(file, number);
  const lock = await acquirePlanLock(dirname(file));
  const temp = join(dirname(file), ".muse-" + randomUUID());
  try {
    const { mode } = await lstat(file);
    const now = await readFile(file);
    const saved = await saveVersion(file, new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(now), { author, summary: `Before restoring version ${number}` });
    await writeFile(temp, text, { flag: "wx", mode: mode & 0o777 });
    await beforeWrite?.();
    await lock.assertOwned();
    if (!(await readFile(file)).equals(now)) throw new Error("File changed while it was restored. Nothing was written. Try again.");
    await rename(temp, file);
    return { saved, restored: await saveVersion(file, text, { author, summary: `Restored version ${number}` }) };
  } finally {
    await rm(temp, { force: true });
    await lock.release();
  }
}
