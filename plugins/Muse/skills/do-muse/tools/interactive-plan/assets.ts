import { copyFile, cp, mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";

export interface FontAsset {
  filename: string;
  family: "Inter Tight" | "JetBrains Mono";
  weight: 400 | 500 | 600 | 700;
  sha256: string;
  sha384: string;
}

interface FontNoticeManifest {
  assets: Array<{
    asset: string;
    package: string;
    version: string;
    notice: string;
  }>;
}

export interface FontNotice {
  package: string;
  version: string;
  assets: string[];
  text: string;
}

export const FONT_ASSETS: readonly FontAsset[] = Object.freeze([
  {
    filename: "inter-tight-latin-400-normal.woff2",
    family: "Inter Tight",
    weight: 400,
    sha256: "6f32da94d4f26e98cb6ccd97034d306aa38945322c816f54a93c7d15dc0905b8",
    sha384: "u/mN3pqUATvc6j4J6YlEHmmcErufxbSSXb1ybDqUvraImsN1ftptcgYSxUQgBPcc",
  },
  {
    filename: "inter-tight-latin-500-normal.woff2",
    family: "Inter Tight",
    weight: 500,
    sha256: "6c0019f88d5bc179f2c972998ed8c14e779254566da9081c5e29f364a0a0aeb6",
    sha384: "Y2dE8dd458RWCZVzjdYQQq8TRRd5588YoQn05UiIqwuFKuOPpHFed3hUsrj6FwcB",
  },
  {
    filename: "inter-tight-latin-600-normal.woff2",
    family: "Inter Tight",
    weight: 600,
    sha256: "db1a039d03ed646ef6a899f9ff92bf2f6fe382a49f1b0992066e85caf88b5be9",
    sha384: "+Y1ZFFlaLcVM6ukqKeboehGnABbWs7xALsVjn8ldSTeMcEHK+95dfnR6CgydETM/",
  },
  {
    filename: "inter-tight-latin-700-normal.woff2",
    family: "Inter Tight",
    weight: 700,
    sha256: "9c4f02f38678f2628292d66c4f7a1a6a06af7ffac4d279359b09074e7d0f1fe0",
    sha384: "I4mPaMrkMgqV6auv6v5icOS41Nb9dmtqNP+OF9Fj0qypDUPXpezNxH/xVFPS7Dxg",
  },
  {
    filename: "jetbrains-mono-latin-400-normal.woff2",
    family: "JetBrains Mono",
    weight: 400,
    sha256: "14425ba9c695763c1547f48a206b7aa60350a33ae23de09f0407877f3fcd89eb",
    sha384: "/4dCc3INKaFZBsZMku6bd44i8Gr1uXW1GYvdcNjsbHXHh2nGnk9G4RAhHf8hx3GT",
  },
  {
    filename: "jetbrains-mono-latin-600-normal.woff2",
    family: "JetBrains Mono",
    weight: 600,
    sha256: "400c6bfda18d5d14acad1c15d6dcb9f8e13c015e7286317e0b9a482539bef147",
    sha384: "CJcnMceWe1sniaYjmkgYIY3CKU5deQQZc389ekYG19zjKrIwnEmdCyVrjyXxdad+",
  },
]);

export const MERMAID_VERSION = "13.0.0";
export const MERMAID_SHA256 = "bf855332d909c8a5ec994c173e012110dea009ff1fc5d562cd736a76d4971bc5";

const sourceAssetDir = join(import.meta.dir, "assets");
const latinUnicodeRange = "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD";

export async function mermaidRuntimeScript(): Promise<string> {
  const [source, license] = await Promise.all([
    readFile(join(sourceAssetDir, "mermaid.min.js"), "utf8"),
    readFile(join(sourceAssetDir, "notices", `mermaid-${MERMAID_VERSION}-LICENSE.txt`), "utf8"),
  ]);
  const notice = `/*! Mermaid ${MERMAID_VERSION}\n${license.replaceAll("*/", "* /")}*/\n`;
  return `<script>${(notice + source).replaceAll("</script", "<\\/script")}</script>`;
}

export async function fontFaceCss(staticMode: boolean): Promise<string> {
  return (await Promise.all(FONT_ASSETS.map(async (asset) => {
    const source = staticMode
      ? `data:font/woff2;base64,${(await readFile(join(sourceAssetDir, asset.filename))).toString("base64")}`
      : `/assets/${asset.filename}`;
    return `@font-face { font-family: "${asset.family}"; font-style: normal; font-display: swap; font-weight: ${asset.weight}; src: url("${source}") format("woff2"); unicode-range: ${latinUnicodeRange}; }`;
  }))).join("\n");
}

export async function readFontNotices(): Promise<FontNotice[]> {
  const manifest = JSON.parse(
    await readFile(join(sourceAssetDir, "notices", "manifest.json"), "utf8"),
  ) as FontNoticeManifest;
  const expectedAssets = new Set(FONT_ASSETS.map((asset) => asset.filename));
  const noticeGroups = new Map<string, Omit<FontNotice, "text"> & { notice: string }>();

  for (const entry of manifest.assets) {
    if (!expectedAssets.has(entry.asset)) continue;
    const key = `${entry.package}\0${entry.version}\0${entry.notice}`;
    const group = noticeGroups.get(key);
    if (group) {
      group.assets.push(entry.asset);
    } else {
      noticeGroups.set(key, {
        package: entry.package,
        version: entry.version,
        assets: [entry.asset],
        notice: entry.notice,
      });
    }
    expectedAssets.delete(entry.asset);
  }

  if (expectedAssets.size > 0) {
    throw new Error(`Missing font notice metadata for: ${[...expectedAssets].join(", ")}`);
  }

  return Promise.all([...noticeGroups.values()].map(async ({ notice, ...metadata }) => ({
    ...metadata,
    text: await readFile(join(sourceAssetDir, notice), "utf8"),
  })));
}

export async function copyFontAssets(distDir: string): Promise<void> {
  const outputDir = join(distDir, "assets");
  await mkdir(outputDir, { recursive: true });
  await Promise.all([
    ...FONT_ASSETS.map((asset) => copyFile(join(sourceAssetDir, asset.filename), join(outputDir, asset.filename))),
    cp(join(sourceAssetDir, "notices"), join(outputDir, "notices"), { recursive: true }),
  ]);
}

export function isFontAsset(filename: string): boolean {
  return FONT_ASSETS.some((asset) => asset.filename === filename);
}
