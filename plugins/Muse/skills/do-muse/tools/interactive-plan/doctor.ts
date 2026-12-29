import { access, constants } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

import { findServer, stateDir, stateFile } from "./server-lifecycle";
import { VERSION } from "./shipped";

export interface Check {
  name: "bun" | "runtime" | "state" | "server" | "browser";
  ok: boolean;
  detail: string;
}

const MIN_BUN = "1.3.0";
const SERVER = {
  running: "The background server is running.",
  none: "No background server. muse open starts one.",
  stale: "The last server is gone. muse open starts a new one.",
  silent: "The background server does not answer. End its process, then run muse open again.",
};

export async function diagnose(): Promise<Check[]> {
  const runtime = await access(join(import.meta.dir, "runtime.mjs")).then(() => true, () => false);
  const writable = await access(stateDir(), constants.W_OK).catch((error) => (error.code === "ENOENT" ? access(homedir(), constants.W_OK) : Promise.reject(error))).then(() => true, () => false);
  const { state } = await findServer();
  const opener = process.platform === "darwin" ? "open" : process.platform === "win32" ? "explorer.exe" : "xdg-open";
  const browser = Bun.which(opener);
  return [
    { name: "bun", ok: Bun.semver.satisfies(Bun.version, ">=" + MIN_BUN), detail: `Bun ${Bun.version}. Muse needs ${MIN_BUN} or later.` },
    { name: "runtime", ok: runtime, detail: runtime ? `Muse ${VERSION} in ${import.meta.dir}` : `runtime.mjs is missing in ${import.meta.dir}. Install Muse again.` },
    { name: "state", ok: writable, detail: writable ? stateFile() : `Cannot write to ${stateDir()}.` },
    { name: "server", ok: state !== "silent", detail: SERVER[state] },
    { name: "browser", ok: Boolean(browser), detail: browser ? `Pages open with ${browser}.` : `${opener} is missing. Use muse open --no-open and open the printed address yourself.` },
  ];
}
