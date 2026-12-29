import { lstat, readFile, realpath } from "node:fs/promises";
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

import { escapeHtml } from "./shared";

/** A repository file that a document refers to, with every way the document writes its path. */
export interface SourceFile {
  path: string;
  names: string[];
  text: string;
}

const MAX_FILE = 200 * 1024;
const MAX_ALL = 2 * 1024 * 1024;
/** Tracked or not, these hold secrets, and a rendered page may be shared. */
const SECRET = /^\.env(?!\.(?:example|sample|template)$)|\.(?:pem|key|p12|pfx)$|^id_(?:rsa|ed25519|ecdsa)$/i;

async function git(cwd: string, ...args: string[]): Promise<string | undefined> {
  try {
    const child = Bun.spawn(["git", "-C", cwd, ...args], { stdin: "ignore", stdout: "pipe", stderr: "ignore" });
    const [out, code] = await Promise.all([new Response(child.stdout).text(), child.exited]);
    return code === 0 ? out : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Reads the files while the page is built, so the server needs no way to read
 * files. Only plain files that git tracks in the document's own repository.
 */
export async function readSources(document: string, references: { links: string[]; paths: string[] }): Promise<SourceFile[]> {
  if (!references.links.length && !references.paths.length) return [];
  const folder = await realpath(dirname(document)).catch(() => undefined);
  const top = folder && (await git(folder, "rev-parse", "--show-toplevel"));
  if (!folder || !top) return [];
  const root = await realpath(top.replace(/\r?\n$/, ""));

  const names = new Map<string, Set<string>>();
  const add = (name: string, full: string) => {
    const path = relative(root, full);
    if (!path || path.startsWith("..") || isAbsolute(path) || SECRET.test(basename(path))) return;
    names.set(path, (names.get(path) ?? new Set()).add(name));
  };
  for (const link of references.links) {
    if (/^(?:[a-z][a-z0-9+.-]*:|#|\/)/i.test(link)) continue;
    try {
      add(link.split("#")[0], resolve(folder, decodeURIComponent(link.split(/[?#]/)[0])));
    } catch {
      // Not a valid address, so not a file either.
    }
  }
  for (const path of references.paths) add(path, resolve(root, path));
  if (!names.size) return [];

  const listed = await git(root, "--literal-pathspecs", "ls-files", "-z", "--stage", "--", ...[...names.keys()].map((path) => path.split(sep).join("/")));
  const files: SourceFile[] = [];
  let total = 0;
  for (const entry of (listed ?? "").split("\0")) {
    const [, mode, path] = entry.match(/^(\d+) \S+ \d\t([\s\S]+)$/) ?? [];
    const wanted = path && names.get(path.split("/").join(sep));
    // 120000 is a link and 160000 another repository.
    if (!wanted || !mode.startsWith("100")) continue;
    const full = join(root, path);
    const found = await lstat(full).catch(() => undefined);
    if (!found?.isFile() || found.size > MAX_FILE || total + found.size > MAX_ALL || (await realpath(full)) !== full) continue;
    const bytes = await readFile(full);
    if (bytes.includes(0)) continue;
    total += bytes.length;
    files.push({ path, names: [...wanted], text: bytes.toString("utf8") });
  }
  return files;
}

interface TreeEntry {
  name: string;
  children?: TreeEntry[];
}

/** Paths a part names: the file of a listing, and every file in a tree. */
export function pathsOf(name: string, props: Record<string, unknown>): string[] {
  if ((name === "Code" || name === "Diff") && typeof props.file === "string") return [props.file];
  if (name !== "FileTree") return [];
  const walk = (entries: TreeEntry[], parent: string): string[] =>
    entries.flatMap((entry) => (entry.children ? walk(entry.children, parent + entry.name + "/") : [parent + entry.name]));
  return walk(props.entries as TreeEntry[], "");
}

export function sourcesHtml(files: SourceFile[]): string {
  const texts = files.map(({ path, names, text }) => `<pre data-source="${escapeHtml(path)}" data-names="${escapeHtml(JSON.stringify(names))}">${escapeHtml(text)}</pre>`).join("");
  return `<div class="muse-sources" hidden>${texts}</div>`;
}

export const sourceDrawer = `<aside class="muse-source" popover="manual" aria-label="Source file"><header><h2></h2><button type="button" class="btn" data-source-close>Close</button></header><pre tabindex="0"></pre></aside>`;

export const sourceScript = `(() => {
  const drawer = document.querySelector('.muse-source');
  const body = drawer.querySelector('pre');
  let from;
  const fileFor = name => [...document.querySelectorAll('.muse-sources > pre')].find(file => JSON.parse(file.dataset.names).includes(name));
  function open(file, line, opener) {
    from = opener;
    drawer.querySelector('h2').textContent = file.dataset.source;
    body.replaceChildren(...file.textContent.split('\\n').map(text => Object.assign(document.createElement('span'), { className: 'muse-source__line', textContent: text + '\\n' })));
    if (!drawer.matches(':popover-open')) drawer.showPopover();
    const target = line && body.children[line - 1];
    if (target) target.classList.add('is-target');
    if (target) target.scrollIntoView({ block: 'center', behavior: 'instant' });
    else body.scrollTop = 0;
    body.focus({ preventScroll: true });
  }
  function close() {
    drawer.hidePopover();
    from?.focus();
  }
  drawer.querySelector('[data-source-close]').onclick = close;
  drawer.onkeydown = event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); } };
  document.addEventListener('click', event => {
    const link = event.target.closest?.('main a[href]');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey) return;
    const [name, hash = ''] = link.getAttribute('href').split('#');
    const file = name && fileFor(name);
    if (!file) return;
    event.preventDefault();
    open(file, Number(hash.match(/^L(\\d+)/)?.[1]), link);
  });
  /** File names in listings and trees become buttons when their text is here. */
  function name(node, path) {
    if (node.querySelector('button') || !fileFor(path)) return;
    const button = Object.assign(document.createElement('button'), { type: 'button', className: 'muse-source__open', textContent: node.textContent });
    button.onclick = () => open(fileFor(path), 0, button);
    node.replaceChildren(button);
  }
  const pathInTree = node => {
    const parts = [];
    for (let item = node.closest('li'); item; item = item.parentElement.closest('.doc-tree li')) parts.unshift((item.querySelector(':scope > .doc-tree__name') ?? item.querySelector('.doc-tree__name')).textContent);
    return parts.join('/').replace(/\\/+/g, '/');
  };
  const start = () => {
    document.querySelectorAll('.doc-code__file').forEach(node => name(node, node.textContent));
    document.querySelectorAll('.doc-tree__name[data-kind="file"]').forEach(node => name(node, pathInTree(node)));
  };
  start();
  document.addEventListener('muse:updated', start);
})();`;
