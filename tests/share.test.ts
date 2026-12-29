import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { chmod, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import puppeteer from "puppeteer";

import { renderPages } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/render-page";

const script = join(import.meta.dir, "../plugins/Muse/skills/do-muse/scripts/share.sh");
const PASSWORD = "pässwort $HOME `id` \"1\"";
const SECRET = "The margin is 41 percent";
const chrome = await puppeteer.executablePath();
let root: string;
let page: string;

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "muse-share-"));
  await mkdir(join(root, "bin"));
  // Keeps a copy of what would be uploaded, with every argument and variable it was given.
  await writeFile(join(root, "bin/vercel"), `#!/bin/bash
echo "vercel $*" >> "${root}/log"; env >> "${root}/log"
case "$1" in
  deploy) cp -R . "${root}/upload"; echo "Production: https://muse-test.vercel.app" ;;
  inspect) echo "https://muse-test.vercel.app" ;;
esac
`);
  await writeFile(join(root, "bin/curl"), `#!/bin/bash\necho "curl $*" >> "${root}/log"; printf 200\n`);
  for (const name of ["vercel", "curl"]) await chmod(join(root, "bin", name), 0o755);
  page = join(root, "page.html");
  await writeFile(page, (await renderPages({ source: `# Quarter\n\n${SECRET}.\n\n<Mermaid caption="Flow" source={"flowchart LR\\n A --> B"} />\n`, format: "mdx", path: "page.mdx" })).staticExport);
});
afterEach(() => rm(root, { recursive: true, force: true }));

async function share(password?: string) {
  const { MUSE_SHARE_PASSWORD: _, ...env } = process.env;
  const child = Bun.spawn(["bash", script, page], { env: { ...env, PATH: `${root}/bin:${env.PATH}`, ...(password === undefined ? {} : { MUSE_SHARE_PASSWORD: password }) }, stdout: "pipe", stderr: "pipe" });
  const [out, err, code] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text(), child.exited]);
  return { out, err, code };
}
const uploaded = async () => Promise.all((await readdir(join(root, "upload"))).sort().map(async (name) => [name, await readFile(join(root, "upload", name), "utf8")] as const));

describe("share.sh", () => {
  test("without a password it uploads the page as it is and keeps search engines away", async () => {
    const { out, code } = await share();
    expect([code, JSON.parse(out)]).toEqual([0, { productionUrl: "https://muse-test.vercel.app" }]);
    const files = Object.fromEntries(await uploaded());
    expect(Object.keys(files)).toEqual(["index.html", "vercel.json"]);
    expect(files["index.html"]).toBe(await readFile(page, "utf8"));
    expect(JSON.parse(files["vercel.json"])).toEqual({ headers: [{ source: "/(.*)", headers: [{ key: "X-Robots-Tag", value: "noindex" }] }] });
  });

  test("an empty password uploads nothing", async () => {
    for (const empty of ["", "  "]) {
      const { err, code } = await share(empty);
      expect([code, err.includes("MUSE_SHARE_PASSWORD is empty")]).toEqual([1, true]);
    }
    expect(existsSync(join(root, "log"))).toBe(false);
  });

  test("a page that cannot be encrypted is not uploaded", async () => {
    await writeFile(join(root, "bin/bun"), "#!/bin/bash\nexit 1\n");
    await chmod(join(root, "bin/bun"), 0o755);
    expect((await share(PASSWORD)).code).not.toBe(0);
    expect(existsSync(join(root, "upload"))).toBe(false);
  });

  test("with a password, neither it nor the page text is in the upload, the log or the output", async () => {
    const { out, err, code } = await share(PASSWORD);
    expect(code).toBe(0);
    const files = await uploaded();
    expect(files.map(([name]) => name)).toEqual(["index.html", "vercel.json"]);
    const log = await readFile(join(root, "log"), "utf8");
    expect(log).toContain("vercel deploy");
    for (const text of [...files.map(([, content]) => content), log, out, err]) {
      for (const hidden of [PASSWORD, SECRET, "Quarter", Buffer.from(SECRET).toString("base64").slice(2, -4)]) expect(text).not.toContain(hidden);
    }
    expect(files[1][1]).toContain("noindex");
    await rm(join(root, "upload"), { recursive: true });
    await share(PASSWORD);
    expect((await uploaded())[0][1]).not.toBe(files[0][1]);
  }, 20000);

  test.skipIf(!existsSync(chrome) && !process.env.CI)("the browser opens the page with the right password only", async () => {
    await share(PASSWORD);
    const browser = await puppeteer.launch({ executablePath: chrome, headless: true, args: process.env.CI ? ["--no-sandbox", "--disable-setuid-sandbox"] : [] });
    try {
      const tab = await browser.newPage();
      const errors: string[] = [];
      tab.on("pageerror", (error) => errors.push(String(error)));
      tab.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
      await tab.goto(pathToFileURL(join(root, "upload/index.html")).href);
      expect(await tab.title()).toBe("Protected page");
      await tab.type("#password", "wrong");
      await tab.keyboard.press("Enter");
      await tab.waitForFunction(() => document.querySelector("#message")?.textContent === "That password is not right.");
      expect(await tab.evaluate(() => document.body.innerText)).not.toContain("margin");
      await tab.keyboard.press("Backspace");
      await tab.type("#password", PASSWORD);
      await tab.keyboard.press("Enter");
      await tab.waitForFunction((text) => document.body?.innerText.includes(text), {}, SECRET);
      expect(await tab.title()).toBe("Quarter");
      // The page works as if it had been opened itself.
      await tab.waitForFunction(() => (document.querySelector(".muse-diagram-tools") as HTMLElement | null)?.hidden === false);
      await tab.click("[data-theme-toggle]");
      expect(await tab.evaluate(() => Boolean(document.documentElement.dataset.theme))).toBe(true);
      expect(errors).toEqual([]);
    } finally {
      await browser.close();
    }
  }, 30000);
});
