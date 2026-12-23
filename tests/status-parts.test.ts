import { describe, expect, spyOn, test } from "bun:test";

import { renderPage } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/render-page.ts";

const path = "docs/status.mdx";
const render = (source: string) => renderPage({ source, format: "mdx", path });
async function renderError(source: string): Promise<string> {
  const error = await render(source).catch((caught: unknown) => caught);
  expect(error).toBeInstanceOf(Error);
  return (error as Error).message;
}
const article = (html: string) => html.match(/<article class="doc">([\s\S]*?)<\/article>/)?.[1] ?? "";

describe("StatusChip", () => {
  test("renders a toned chip with its printed label", async () => {
    const html = article(await render('Rollout is <StatusChip tone="warn" label="At risk" /> this week.\n'));
    expect(html).toContain('<span class="doc-chip" data-tone="warn">');
    expect(html).toContain("At risk</span>");
  });

  test("a bad tone names the line", async () => {
    const message = await renderError('Intro\n\n<StatusChip tone="red" label="Bad" />\n');
    expect(message).toContain(`${path}:3:1`);
    expect(message).toContain("<StatusChip>");
    expect(message).toContain("tone");
  });

  test("a blank label is refused", async () => {
    const message = await renderError('<StatusChip tone="ok" label="  " />\n');
    expect(message).toContain(`${path}:1:1`);
    expect(message).toContain("label");
  });
});

const pipeTable = `# Status

<Table caption="Muse revival phases" rowHeaders>
Phase | Work | Status | Note
muse-p1 | Poncho document layer | [ok] Done | Poncho PR #1, merged
rd-p4 | Review loop and CLI | [stop] Blocked | Waits on rd-p3
rd-p5 | MCP and skill | [neutral] Not started | Waits on rd-p4
</Table>
`;

describe("Table pipe rows", () => {
  test("the first row is the header and [tone] label cells become chips", async () => {
    const html = article(await render(pipeTable));
    expect(html).toContain("<caption>Muse revival phases</caption>");
    expect(html).toContain('<th scope="col">Phase</th><th scope="col">Work</th><th scope="col">Status</th><th scope="col">Note</th>');
    expect(html).toContain('<th scope="row">muse-p1</th>');
    expect(html).toContain('<td><span class="doc-chip" data-tone="ok">');
    expect(html).toContain("Done</span></td>");
    expect(html).toContain('data-tone="stop"');
    expect(html).toContain('data-tone="neutral"');
    expect(html).toContain("<td>Poncho PR #1, merged</td>");
    expect(html).not.toContain("[ok]");
  });

  test("Markdown inside the body is kept as written", async () => {
    const html = article(await render('<Table caption="Literal">\nName | Pattern\nstar | *not emphasis* and `code`\n</Table>\n'));
    expect(html).toContain("<td>*not emphasis* and `code`</td>");
  });

  test("escaped brackets and pipes stay literal", async () => {
    const html = article(await render('<Table caption="Escapes">\nTag | Value\n\\[draft] note | a \\| b\n</Table>\n'));
    expect(html).toContain("<td>[draft] note</td>");
    expect(html).toContain("<td>a | b</td>");
  });

  test("a row with the wrong number of cells names its own line", async () => {
    const message = await renderError('# Status\n\n<Table caption="Bad">\nA | B | C\n1 | 2 | 3\n4 | 5\n</Table>\n');
    expect(message).toContain(`${path}:6:1`);
    expect(message).toContain("<Table>");
    expect(message).toContain("2 cells");
    expect(message).toContain("3 columns");
  });

  test("an unknown tone names its cell", async () => {
    const message = await renderError('<Table caption="Bad">\nPhase | Status\np1 | [okay] Done\n</Table>\n');
    expect(message).toContain(`${path}:3:6`);
    expect(message).toContain("[okay]");
    expect(message).toContain("ok, warn, info, stop, neutral");
  });

  test("a body and rows together are refused", async () => {
    const message = await renderError('<Table caption="Both" columns={["A"]} rows={[["1"]]}>\nA\n1\n</Table>\n');
    expect(message).toContain(`${path}:1:1`);
    expect(message).toContain("<Table>");
  });

  test("a Table with neither body nor rows is refused", async () => {
    const message = await renderError('<Table caption="Empty" />\n');
    expect(message).toContain(`${path}:1:1`);
    expect(message).toContain("<Table>");
  });

  test("rows and columns as props still render", async () => {
    const html = article(await render('<Table caption="Props" columns={["A", "B"]} rows={[["1", { chip: { tone: "info", label: "In review" } }]]} />\n'));
    expect(html).toContain('data-tone="info"');
  });
});

describe("StatusBoard", () => {
  test("renders toned stats from pipe rows", async () => {
    const html = article(await render(`<StatusBoard label="Rollout health">
Regions live | 1 | [ok] On track | EU this week
At risk | 1 | [warn] At risk
Blocked | 1 | [stop] Blocked | waits on QA
Open questions | 3
</StatusBoard>
`));
    expect(html).toContain('data-block="stats"');
    expect(html).toContain('aria-label="Rollout health"');
    expect((html.match(/class="doc-stat"/g) ?? []).length).toBe(4);
    expect(html).toContain('<div class="doc-stat" data-tone="ok"><dt>Regions live</dt><dd class="doc-stat__value">1</dd>');
    expect(html).toContain("On track</span>");
    expect(html).toContain('<dd class="doc-stat__delta">EU this week</dd>');
    expect(html).toContain('<div class="doc-stat"><dt>Open questions</dt><dd class="doc-stat__value">3</dd></div>');
  });

  test("a row without a value names its line", async () => {
    const message = await renderError('<StatusBoard label="Health">\nRegions live | 1\nOnly a label\n</StatusBoard>\n');
    expect(message).toContain(`${path}:3:1`);
    expect(message).toContain("<StatusBoard>");
  });

  test("a status cell without a tone names its cell", async () => {
    const message = await renderError('<StatusBoard label="Health">\nRegions | 1 | On track\n</StatusBoard>\n');
    expect(message).toContain(`${path}:2:15`);
    expect(message).toContain("[tone]");
  });

  test("the label is required", async () => {
    const message = await renderError("<StatusBoard>\nRegions | 1\n</StatusBoard>\n");
    expect(message).toContain(`${path}:1:1`);
    expect(message).toContain("label");
  });
});

describe("a leading byte-order mark does not shift the rows", () => {
  test("the last cell keeps every character", async () => {
    const source = '<Table caption="T">\nA | B\nx | 100\n</Table>\n';
    const withBom = article(await render(`\uFEFF${source}`));
    expect(withBom).toContain("<td>100</td>");
    expect(withBom).toBe(article(await render(source)));
  });

  test("errors keep their line and column", async () => {
    const message = await renderError('\uFEFF<Table caption="T">\nA | B\nx | [okay] y\n</Table>\n');
    expect(message).toContain(`${path}:3:5`);
  });
});

describe("pipe rows inside containers", () => {
  test("a Table in a blockquote reads rows without the > markers", async () => {
    const html = article(await render('> <Table caption="T">\n> A | B\n> [warn] Late | X\n> </Table>\n'));
    expect(html).toContain('<td><span class="doc-chip" data-tone="warn">');
    expect(html).not.toContain("&gt; [warn]");
    expect(html).toContain("<td>X</td>");
  });

  test("a Table in a list item reads rows without the indent", async () => {
    const html = article(await render('- Item\n\n  <Table caption="T">\n  A | B\n  [ok] Done | Y\n  </Table>\n'));
    expect(html).toContain('data-tone="ok"');
    expect(html).toContain("<td>Y</td>");
  });

  test("errors in a quoted Table keep the physical column", async () => {
    const message = await renderError('> <Table caption="T">\n> A | B\n> x | [okay] y\n> </Table>\n');
    expect(message).toContain(`${path}:3:7`);
  });

  test("a literal > in an unquoted cell is kept", async () => {
    const html = article(await render('<Table caption="T">\nA | B\n> 5 | x\n</Table>\n'));
    expect(html).toContain("<td>&gt; 5</td>");
  });
});

describe("pipe bodies with no header row", () => {
  test("a separator-only Table names its first line", async () => {
    const message = await renderError('Intro\n\n<Table caption="T">\n--- | ---\n</Table>\n');
    expect(message).toContain(`${path}:4:1`);
    expect(message).toContain("<Table>");
    expect(message).toContain("header");
  });

  test("a separator-only StatusBoard names its first line", async () => {
    const message = await renderError('<StatusBoard label="B">\n---\n</StatusBoard>\n');
    expect(message).toContain(`${path}:2:1`);
    expect(message).toContain("<StatusBoard>");
  });
});

describe("blank required cells name their own cell", () => {
  test("a blank StatusBoard value", async () => {
    const message = await renderError('<StatusBoard label="B">\nOk|1\nBad||[ok] Hi\n</StatusBoard>\n');
    expect(message).toContain(`${path}:3:5`);
    expect(message).toContain("value");
  });

  test("a blank StatusBoard label", async () => {
    const message = await renderError('<StatusBoard label="B">\n|  | 4 |\n</StatusBoard>\n');
    expect(message).toContain(`${path}:2:2`);
    expect(message).toContain("label");
  });

  test("a blank Table header cell", async () => {
    const message = await renderError('<Table caption="T">\nA || C\na|b|c\n</Table>\n');
    expect(message).toContain(`${path}:2:4`);
    expect(message).toContain("header");
  });

  test("a blank data cell in a Table is still allowed", async () => {
    const html = article(await render('<Table caption="T">\nA | B | C\nx |  | z\n</Table>\n'));
    expect(html).toContain("<td>x</td><td></td><td>z</td>");
  });
});

describe("Muse's private props cannot come from a spread", () => {
  test("a spread __musePipe on StatusChip is refused at the tag", async () => {
    const message = await renderError('Intro\n\n<StatusChip {...{ __musePipe: JSON.stringify({ label: "x", tone: "ok" }) }} />\n');
    expect(message).toContain(`${path}:3:1`);
    expect(message).toContain("<StatusChip>");
    expect(message).toContain("reserved");
  });

  test("a spread __musePipe on Callout is refused at the tag", async () => {
    const message = await renderError('<Callout {...{ __musePipe: "oops" }}>Hi</Callout>\n');
    expect(message).toContain(`${path}:1:1`);
    expect(message).toContain("reserved");
  });

  test("a spread __museAt cannot move an error", async () => {
    const message = await renderError('Intro\n\n<Code {...{ __museAt: "elsewhere.mdx:9:9" }} code={45} />\n');
    expect(message).toContain(`${path}:3:1`);
    expect(message).not.toContain("elsewhere.mdx");
  });
});

describe("quote markers come from the enclosing blockquotes", () => {
  test("a lazy line with fewer markers in a nested quote", async () => {
    const html = article(await render('> > <Table caption="T">\n> > A | B\n> [warn] Late | X\n> > </Table>\n'));
    expect(html).toContain('<td><span class="doc-chip" data-tone="warn">');
    expect(html).not.toContain("&gt; [warn]");
  });

  test("a fully lazy line in a quote", async () => {
    const html = article(await render('> <Table caption="T">\n> A | B\n[ok] Done | Y\n> </Table>\n'));
    expect(html).toContain('data-tone="ok"');
  });

  test("a JSX wrapper on the same line is not a quote", async () => {
    const html = article(await render('<div><Table caption="T">\nA | B\n> 5 | X\n</Table></div>\n'));
    expect(html).toContain("<td>&gt; 5</td>");
  });

  test("a lazy quoted error keeps its physical column", async () => {
    const message = await renderError('> > <Table caption="T">\n> > A | B\n> x | [okay] y\n> > </Table>\n');
    expect(message).toContain(`${path}:3:7`);
  });
});

describe("an escaped > in a quoted Table", () => {
  test("stays a literal > in the cell", async () => {
    const html = article(await render('> <Table caption="T">\n> A | B\n> \\> 5 | Z\n> </Table>\n'));
    expect(html).toContain("<td>&gt; 5</td>");
  });
});

describe("outer pipes are found by the scanner", () => {
  test("an escaped backslash before the closing pipe", async () => {
    const html = article(await render('<Table caption="T">\nA | B\n| a | C:\\\\|\n</Table>\n'));
    expect(html).toContain("<td>C:\\</td>");
  });

  test("an escaped pipe at the end of a row stays literal", async () => {
    const html = article(await render('<Table caption="T">\nA | B\na | x \\|\n</Table>\n'));
    expect(html).toContain("<td>x |</td>");
  });

  test("a StatusBoard row ending in an escaped backslash", async () => {
    const html = article(await render('<StatusBoard label="B">\n| Path | 1 | | C:\\\\|\n</StatusBoard>\n'));
    expect(html).toContain('<dd class="doc-stat__delta">C:\\</dd>');
  });
});

describe("render tokens never collide", () => {
  test("two Tables keep their own rows when randomUUID repeats", async () => {
    const uuid = spyOn(crypto, "randomUUID").mockReturnValue("00000000-0000-4000-8000-000000000000");
    try {
      const html = article(await render('<Table caption="One">\nA | B\nLate | X\n</Table>\n\n<Table caption="Two">\nA | B\nOther | X\n</Table>\n'));
      expect(html).toContain("<td>Late</td>");
      expect(html).toContain("<td>Other</td>");
    } finally {
      uuid.mockRestore();
    }
  });
});

describe("bare CR line endings", () => {
  test("rows split on CR as they do on LF", async () => {
    const source = '<Table caption="T">\nA | B\nx | [ok] Done\ny | 2\n</Table>\n';
    expect(article(await render(source.replaceAll("\n", "\r")))).toBe(article(await render(source)));
  });

  test("errors keep their line on CR input", async () => {
    const message = await renderError('<Table caption="T">\rA | B\rx | [okay] y\r</Table>\r');
    expect(message).toContain(`${path}:3:5`);
  });
});
