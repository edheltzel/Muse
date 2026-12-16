import { expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";

const ROOT_RELATIVE = /(?<!plugins\/Muse\/)vendor\/rfm/;

test("vendor AGENTS.md has no stale root-relative vendor/rfm paths", () => {
  expect(readFileSync("plugins/Muse/vendor/rfm/AGENTS.md", "utf8")).not.toMatch(ROOT_RELATIVE);
});

test("the addendum points at the real RFM location", () => {
  const lines = readFileSync("docs/plans/2026-12-14-muse-roughdraft-addendum.md", "utf8").split(
    "\n",
  );
  for (const line of lines.filter((l) => /vendor\/rfm/.test(l)))
    expect(line).not.toMatch(ROOT_RELATIVE);
  expect(existsSync("plugins/Muse/vendor/rfm/LICENSE")).toBe(true);
});
