import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const skill = join(import.meta.dir, "..", "plugins", "Muse", "skills", "do-muse");
const read = (path: string) => readFileSync(join(skill, path), "utf8");

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light! + 0.05) / (dark! + 0.05);
}

/** Each template declares every token twice: the default theme, then the other one. */
function token(css: string, name: string, theme: number): string {
  const values = [...css.matchAll(new RegExp(`--${name}:\\s*([^;]+);`, "g"))].map((match) => match[1]!.trim());
  expect(values).toHaveLength(2);
  expect(values[theme]).toMatch(/^#[0-9a-f]{6}$/i);
  return values[theme]!;
}

function rules(css: string): Array<{ selector: string; body: string }> {
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((match) => ({ selector: match[1]!.trim(), body: match[2]! }));
}

const templates = ["architecture", "data-table", "mermaid-flowchart", "slide-deck"];

describe("secondary text in the HTML templates is readable", () => {
  for (const name of templates) {
    for (const theme of [0, 1]) {
      test(`${name}, theme ${theme + 1} of 2, reaches 4.5:1 on every text surface`, () => {
        const css = read(`templates/${name}.html`);
        const dim = token(css, "text-dim", theme);
        for (const surface of ["bg", "surface", "surface2"]) {
          expect(contrast(dim, token(css, surface, theme))).toBeGreaterThanOrEqual(4.5);
        }
      });
    }

    test(`${name} never fades secondary text or puts it on the code background`, () => {
      const css = read(`templates/${name}.html`).match(/<style>([\s\S]*?)<\/style>/)![1]!;
      const dimmed = rules(css).filter(({ body }) => /(?:^|[\s;])color:\s*var\(--text-dim\)/.test(body));
      expect(dimmed.length).toBeGreaterThan(0);
      for (const { selector, body } of dimmed) {
        expect(`${selector}: ${body.match(/(?:^|[\s;])opacity:[^;]+/)?.[0].trim() ?? "none"}`).toBe(`${selector}: none`);
        expect(body).not.toContain("var(--code-bg)");
      }
    });

    test(`${name} never uses the accent as a text color`, () => {
      expect(read(`templates/${name}.html`).match(/(?:^|[\s;"])color:\s*var\(--(?:accent|plum)\)/m)?.[0].trim() ?? "none").toBe("none");
    });
  }
});

describe("slides follow the Poncho rules", () => {
  const banned: Array<[string, RegExp]> = [
    ["gradients", /(?:linear|radial|conic)-gradient\(/],
    ["text shadows", /text-shadow\s*:/],
    ["box shadows", /box-shadow\s*:/],
    ["backdrop blur", /backdrop-filter\s*:/],
    ["staggered reveals", /transition-delay\s*:|animation-delay\s*:|class="[^"]*\breveal\b/],
    ["a per-page font", /Georgia/],
    ["accent-coloured text", /(?:^|[\s;"])color:\s*var\(--(?:accent|plum)\)/m],
  ];

  for (const file of ["templates/slide-deck.html", "references/slide-patterns.md"]) {
    for (const [label, pattern] of banned) {
      test(`${file} has no ${label}`, () => {
        expect(read(file).match(pattern)?.[0] ?? "none").toBe("none");
      });
    }
  }
});
