import { RFM_FIXTURE_CORPUS } from "./fixtures/review/corpus";
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { compile } from "@mdx-js/mdx";
import { parse as parseYaml, parseDocument } from "yaml";
import {
  appendRoughdraftReply,
  extractRoughdraftReviewIndex,
  markRoughdraftResolved,
  validateRoughdraftMarkdown,
} from "../plugins/Muse/vendor/rfm/src/index";
import { appendMuseReply } from "../plugins/Muse/skills/do-muse/tools/interactive-plan/review-write";
import {
  liftReviewLayer,
  restoreReviewLayer,
} from "../plugins/Muse/skills/do-muse/tools/interactive-plan/review-layer";

const ENDMATTER = [
  "---",
  "comments:",
  "  c1:",
  "    by: ed",
  '    at: "2026-12-14T15:02:00Z"',
  "  c2:",
  "    by: ed",
  '    at: "2026-12-14T15:04:00Z"',
  "    block: table-1",
  "    target: rows",
  "suggestions:",
  "  s1:",
  "    by: ed",
  '    at: "2026-12-14T15:03:00Z"',
  "answers:",
  "  window: 7 days",
  "review:",
  "  status: done-reviewing",
  "",
].join("\n");

const MDX = [
  "# Billing retry",
  "",
  "We retry failed charges {~~three~>four~~}{#s1} times over {==five days==}{>>Is five enough?<<}{#c1}.",
  "",
  "<Steps>",
  '  <Step title="Queue">Failed charges go to `retry_queue`.</Step>',
  "</Steps>",
  "",
  '<Table columns={["Risk"]} rows={[["Double charge"]]} />',
  "{>>Add a row for SCA.<<}{#c2}",
  "",
  "Code span `{>>not a comment<<}{#x1}` stays.",
  "",
  "```md",
  "{==fenced==}{>>ignored<<}{#c9}",
  "```",
  "",
  ENDMATTER,
].join("\n");

describe("MDX review layer", () => {
  test("raw MDX with review marks does not compile", async () => {
    expect(await compiles(MDX)).toBe(false);
  });

  test("lifted MDX compiles and restores byte for byte", async () => {
    const lifted = liftReviewLayer(MDX);
    await compile(lifted.source);
    expect(lifted.source).not.toContain("{>>Is five");
    expect(lifted.spans.map((s) => s.kind)).toEqual(["substitution", "highlight", "comment"]);
    expect(restoreReviewLayer(lifted.source, lifted)).toBe(MDX);
  });

  test("marks inside code spans and fences are ignored", () => {
    const lifted = liftReviewLayer(MDX);
    expect(lifted.source).toContain("`{>>not a comment<<}{#x1}`");
    expect(lifted.source).toContain("{==fenced==}{>>ignored<<}{#c9}");
  });

  test("endmatter is lifted and restored", () => {
    const lifted = liftReviewLayer(MDX);
    expect(lifted.source).not.toContain("comments:");
    expect(lifted.endmatter).toBe("\n" + ENDMATTER);
  });

  test("a file with no review marks is unchanged", async () => {
    const plain = "# Title\n\nJust <b>text</b> and {1 + 1}.\n";
    const lifted = liftReviewLayer(plain);
    expect(lifted.source).toBe(plain);
    expect(lifted.spans).toEqual([]);
    expect(restoreReviewLayer(lifted.source, lifted)).toBe(plain);
  });

  test("an unclosed opener makes the document invalid MDX and is refused clearly", () => {
    expect(() => liftReviewLayer("Broken {==open\n\nnext paragraph {>>x<<}")).toThrow(
      /not valid MDX/,
    );
  });

  test("legacy attribute metadata is lifted with its mark", () => {
    const text =
      'Use {>>Needs a source.<<}{id="c1" by="user" at="2026-04-28T12:00:00.000Z"} here.\n';
    const lifted = liftReviewLayer(text);
    expect(lifted.spans).toHaveLength(1);
    expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
  });
});

describe("RFM 0.2 compatibility", () => {
  const MD = MDX.replace(/<Steps>[\s\S]*?\n\n<Table[^\n]*\n/, "");

  test("a Muse file with comments, suggestions and extra keys validates", () => {
    const result = validateRoughdraftMarkdown(MD);
    expect(result.errors).toEqual([]);
    expect(result.ok).toBe(true);
    expect(result.version).toBe("0.2");
    expect(result.summary.comments).toBe(2);
    expect(result.summary.suggestions).toBe(1);
  });

  test("the MDX file also passes the unmodified validator", () => {
    expect(validateRoughdraftMarkdown(MDX).errors).toEqual([]);
  });

  test("Roughdraft writers keep Muse-only keys", () => {
    const replied = appendRoughdraftReply(MD, {
      parentId: "c1",
      message: "Seven days.",
      author: "AI",
      at: "2026-12-14T15:06:00Z",
    });
    const resolved = markRoughdraftResolved(replied, { targetId: "c1" });
    for (const needle of [
      "block: table-1",
      "target: rows",
      "window: 7 days",
      "status: done-reviewing",
    ]) {
      expect(resolved).toContain(needle);
    }
    expect(validateRoughdraftMarkdown(resolved).errors).toEqual([]);
    const ids = extractRoughdraftReviewIndex(resolved).items.map((i) => i.id);
    expect(ids).toEqual(expect.arrayContaining(["c1", "c2", "s1"]));
    expect(ids).toHaveLength(4);
  });

  test("keys are never renamed", () => {
    expect(MD).toContain("comments:");
    expect(MD).toContain("suggestions:");
  });
});

async function compiles(source: string): Promise<boolean> {
  try {
    await compile(source);
    return true;
  } catch {
    return false;
  }
}

async function liftsCleanly(source: string, spans: number): Promise<void> {
  const lifted = liftReviewLayer(source);
  expect(lifted.spans).toHaveLength(spans);
  expect(await compiles(lifted.source)).toBe(true);
  expect(restoreReviewLayer(lifted.source, lifted)).toBe(source);
}

const DOC_COMMENT = [
  "Text",
  "",
  "---",
  "comments:",
  "  c1:",
  '    body: "{>>note<<}"',
  "    by: ed",
  '    at: "2026-04-28T12:00:00.000Z"',
  "",
].join("\n");

describe("RFM-01 JSX attributes and expressions are not prose", () => {
  test("mark text in a JSX attribute string stays", async () => {
    await liftsCleanly('<Card title="{>>example<<}" />\n', 0);
  });
  test("mark text in a JS string expression stays", async () => {
    await liftsCleanly('{"{++example++}"}\n', 0);
  });
  test("mark text in frontmatter stays", () => {
    const text = '---\ntitle: "{>>example<<}"\n---\n\n# Text {>>real<<}{#c1}\n';
    const lifted = liftReviewLayer(text);
    expect(lifted.source).toContain('title: "{>>example<<}"');
    expect(lifted.spans).toHaveLength(1);
    expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
  });
  test("prose inside a component is still lifted", async () => {
    await liftsCleanly('<Callout tone="warn">Ship {==after QA==}{>>when?<<}{#c1}</Callout>\n', 1);
  });
});

describe("RFM-02 endmatter detection follows RFM", () => {
  test("CRLF endmatter is lifted", async () => {
    const text = DOC_COMMENT.replaceAll("\n", "\r\n");
    expect(validateRoughdraftMarkdown(text).errors).toEqual([]);
    const lifted = liftReviewLayer(text);
    expect(lifted.endmatter).toContain("comments:");
    expect(await compiles(lifted.source)).toBe(true);
    expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
  });
  test("a quoted comments key is endmatter", () => {
    const text = DOC_COMMENT.replace("comments:", '"comments":');
    expect(extractRoughdraftReviewIndex(text).items).toHaveLength(1);
    expect(liftReviewLayer(text).endmatter).toContain('"comments":');
  });
  test("a trailing section that RFM ignores stays in the body", () => {
    const text = "Body\n\n---\ncomments: ordinary prose";
    expect(extractRoughdraftReviewIndex(text).items).toHaveLength(0);
    const lifted = liftReviewLayer(text);
    expect(lifted.endmatter).toBe("");
    expect(lifted.source).toBe(text);
  });
});

describe("RFM-03 metadata grammar", () => {
  const META = 'id="c1" by="ed" at="2026-04-28T12:00:00Z"';
  test("space after the opening brace", async () => {
    const text = "{>>abc<<}{ " + META + "}\n";
    expect(validateRoughdraftMarkdown(text).errors).toEqual([]);
    await liftsCleanly(text, 1);
  });
  test("a long author", async () => {
    const text = '{>>note<<}{id="c1" by="' + "x".repeat(410) + '" at="2026-04-28T12:00:00Z"}\n';
    expect(validateRoughdraftMarkdown(text).errors).toEqual([]);
    await liftsCleanly(text, 1);
  });
  test("legacy metadata with an at sign in a value", async () => {
    const text = "{>>note<<}{@id:c1; by:a@b.com; at:2026-04-28T12:00:00.000Z@}\n";
    expect(validateRoughdraftMarkdown(text).errors).toEqual([]);
    await liftsCleanly(text, 1);
  });
});

describe("RFM-04 closing delimiters follow RFM", () => {
  test("a comment body that spans paragraphs", async () => {
    const text = '{>>abc\n\ndef<<}{ id="c1" by="ed" at="2026-04-28T12:00:00Z"}\n';
    expect(validateRoughdraftMarkdown(text).errors).toEqual([]);
    await liftsCleanly(text, 1);
  });
});

describe("RFM-05 code contexts", () => {
  test("fenced code inside a blockquote is lifted like RFM, code stays clean", async () => {
    const text = "> ~~~md\n> code {>>x<<}{#c1}\n> ~~~\n";
    const lifted = liftReviewLayer(text);
    expect(lifted.spans).toHaveLength(1);
    expect(lifted.source).toContain("> code \n> ~~~");
    expect(await compiles(lifted.source)).toBe(true);
    expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
  });
  test("an inline code example of the placeholder does not throw", async () => {
    await liftsCleanly('Use `<MuseReview n="0" />` here {>>c<<}{#c1}\n', 1);
  });
});

describe("RFM-06 placeholder identity", () => {
  test("a forged placeholder in the source cannot collide", async () => {
    const text = '<MuseReview\nn="0" />\n\n{>>hi<<}\n';
    const lifted = liftReviewLayer(text);
    expect(await compiles(lifted.source)).toBe(true);
    expect(restoreReviewLayer(lifted.source, lifted)).toBe(text);
  });
  test("restore rejects a removed placeholder", () => {
    const lifted = liftReviewLayer("{>>one<<}{#c1}\n");
    expect(() => restoreReviewLayer("", lifted)).toThrow();
  });
  test("restore rejects a duplicated placeholder", () => {
    const lifted = liftReviewLayer("{>>one<<}{#c1}\n");
    expect(() => restoreReviewLayer(lifted.source + lifted.source, lifted)).toThrow();
  });
});

describe("lift agrees with RFM on what is a comment or suggestion", () => {
  for (const [name, text] of Object.entries(RFM_FIXTURE_CORPUS)) {
    test(name, () => {
      const lifted = liftReviewLayer(text);
      const bodyLength = text.length - lifted.endmatter.length;
      const items = extractRoughdraftReviewIndex(text).items.filter((i) => i.offset < bodyLength);
      let cursor = 0;
      const ranges = lifted.spans.map((span) => {
        const start = text.indexOf(span.raw, cursor);
        cursor = start + span.raw.length;
        return { start, end: cursor, kind: span.kind };
      });
      for (const item of items) {
        const range = ranges.find((r) => r.start <= item.offset && item.endOffset <= r.end);
        expect(range).toBeDefined();
        if (range?.kind !== "highlight") {
          expect([range?.start, range?.end]).toEqual([item.offset, item.endOffset]);
        } else {
          expect(range.end).toBeGreaterThanOrEqual(item.endOffset);
        }
      }
      for (const range of ranges.filter((r) => r.kind !== "highlight")) {
        expect(items.some((i) => i.offset === range.start && i.endOffset === range.end)).toBe(true);
      }
    });
  }
});

describe("two-way preservation with a Muse-written golden file", () => {
  const golden = readFileSync(
    join(import.meta.dir, "fixtures", "review", "golden-muse-written.md"),
    "utf8",
  );
  const muse = ["block: notify", "target: paragraph", "window: 7 days", "status: done-reviewing"];

  test("the golden file validates as RFM 0.2 with all feedback", () => {
    const result = validateRoughdraftMarkdown(golden);
    expect(result.errors).toEqual([]);
    expect(result.summary).toMatchObject({ comments: 3, suggestions: 1 });
  });

  test("Roughdraft then Muse: reply and resolve keep Muse keys, lift restores identically", async () => {
    const roughdraftEdited = markRoughdraftResolved(
      appendRoughdraftReply(golden, {
        parentId: "c2",
        message: "Added.",
        author: "AI",
        at: "2026-12-14T16:00:00Z",
      }),
      { targetId: "c1" },
    );
    const lifted = liftReviewLayer(roughdraftEdited);
    expect(await compiles(lifted.source)).toBe(true);
    const museReadback = restoreReviewLayer(lifted.source, lifted);
    expect(museReadback).toBe(roughdraftEdited);
    for (const key of muse) expect(museReadback).toContain(key);
    expect(validateRoughdraftMarkdown(museReadback).errors).toEqual([]);
    const ids = extractRoughdraftReviewIndex(museReadback).items.map((i) => i.id);
    expect(ids).toEqual(expect.arrayContaining(["c1", "c2", "c3", "s1"]));
    expect(ids).toHaveLength(5);
  });

  test("Muse then Roughdraft: a Muse-only endmatter key survives Roughdraft writers", () => {
    const withMuseKey = golden.replace("review:\n", "review:\n  reviewer: ed\n");
    expect(validateRoughdraftMarkdown(withMuseKey).errors).toEqual([]);
    const edited = markRoughdraftResolved(
      appendRoughdraftReply(withMuseKey, {
        parentId: "c1",
        message: "Yes.",
        author: "AI",
        at: "2026-12-14T16:00:00Z",
      }),
      { targetId: "s1" },
    );
    expect(edited).toContain("reviewer: ed");
    for (const key of muse) expect(edited).toContain(key);
    expect(validateRoughdraftMarkdown(edited).errors).toEqual([]);
  });
});

const MARK = '{>>check<<}{id="c1" by="ed" at="2026-04-28T12:00:00Z"}';

describe("RFM-01 JS string escapes", () => {
  test("an escaped double quote inside an expression string", async () => {
    await liftsCleanly('{"a\\"{>>demo<<}"}\n', 0);
  });
  test("an escaped single quote inside an expression string", async () => {
    await liftsCleanly("{'a\\'{>>demo<<}'}\n", 0);
  });
});

describe("RFM-09 Markdown escapes", () => {
  test("an escaped brace before a mark", async () => {
    const text = "Use \\{ " + MARK + " \\}.\n";
    expect(validateRoughdraftMarkdown(text).errors).toEqual([]);
    await liftsCleanly(text, 1);
  });
  test("an escaped angle bracket before a mark", async () => {
    const text = "Use \\<foo " + MARK + " then > 5.\n";
    expect(validateRoughdraftMarkdown(text).errors).toEqual([]);
    await liftsCleanly(text, 1);
  });
});

describe("RFM-10 ESM boundaries", () => {
  test("CRLF blank line after an export", async () => {
    await liftsCleanly("export const x = 1\r\n\r\nText " + MARK + "\r\n", 1);
  });
  test("whitespace-only blank line after an export", async () => {
    await liftsCleanly("export const x = 1\n  \nText " + MARK + "\n", 1);
  });
});

describe("RFM-11 frontmatter only at the start with a valid boundary", () => {
  test("two thematic breaks are not frontmatter", async () => {
    await liftsCleanly("---\n\nText " + MARK + "\n\n---\n\nEnd\n", 1);
  });
  test("a thematic break after other text is not frontmatter", async () => {
    await liftsCleanly("Intro\n\n---\ntitle: x\n---\n\nText " + MARK + "\n", 1);
  });
});

describe("RFM-03 id length", () => {
  test("a 70 character id reference", async () => {
    const id = "c" + "1".repeat(70);
    const text =
      "Text {>>note<<}{#" +
      id +
      "}\n\n---\ncomments:\n  " +
      id +
      ':\n    by: ed\n    at: "2026-04-28T12:00:00Z"\n';
    expect(validateRoughdraftMarkdown(text).errors).toEqual([]);
    await liftsCleanly(text, 1);
  });
});

describe("RFM-05 fence nesting", () => {
  test("a quoted fence line inside an unquoted fence does not close it", async () => {
    const text = "~~~md\n> ~~~\n~~~\n\nText " + MARK + "\n";
    await liftsCleanly(text, 1);
  });
  test("a closing run with an info string does not close the fence", async () => {
    const text = "~~~\n~~~ not a closer\n{>>inside<<}{#c9}\n~~~\n\nText " + MARK + "\n";
    const lifted = liftReviewLayer(text);
    expect(lifted.spans).toHaveLength(1);
    expect(lifted.source).toContain("{>>inside<<}{#c9}");
  });
  test("a shorter closing run does not close the fence", () => {
    const text = "````\n```\n{>>inside<<}{#c9}\n````\n\nText " + MARK + "\n";
    const lifted = liftReviewLayer(text);
    expect(lifted.spans).toHaveLength(1);
    expect(lifted.source).toContain("{>>inside<<}{#c9}");
  });
});

describe("RFM-13 a real second feedback write after a Roughdraft write", () => {
  const golden = readFileSync(
    join(import.meta.dir, "fixtures", "review", "golden-muse-written.md"),
    "utf8",
  );

  function museWrite(text: string): string {
    const lifted = liftReviewLayer(text);
    const replied = appendMuseReply(restoreReviewLayer(lifted.source, lifted), {
      parentId: "c2",
      id: "c9",
      message: "Muse reviewer: agreed, add the SCA step.",
      author: "muse-agent",
      at: "2026-12-14T17:00:00Z",
    });
    const marker = "\n---\n";
    const at = replied.lastIndexOf(marker);
    const doc = parseDocument(replied.slice(at + marker.length));
    doc.setIn(["review", "reviewer"], "muse-agent");
    doc.setIn(["answers", "decision"], "ship");
    return replied.slice(0, at + marker.length) + String(doc);
  }

  test("both reviewers' bodies, parent ids and unknown keys survive", () => {
    const roughdraftWrite = appendRoughdraftReply(golden, {
      parentId: "c1",
      message: "Roughdraft reviewer: five days is fine.",
      author: "roughdraft-user",
      at: "2026-12-14T16:00:00Z",
    });
    const final = museWrite(roughdraftWrite);
    expect(validateRoughdraftMarkdown(final).errors).toEqual([]);

    const end = parseYaml(final.slice(final.lastIndexOf("\n---\n") + 5)) as {
      comments: Record<string, { block?: string; target?: string }>;
      suggestions: Record<string, { by: string }>;
      answers: Record<string, string>;
      review: Record<string, string>;
    };
    const replies = extractRoughdraftReviewIndex(final).items.filter(
      (item) => item.kind === "reply",
    );
    expect(replies).toHaveLength(3);
    expect(replies.find((item) => item.author === "AI")).toMatchObject({
      parentId: "c1",
      text: "Seven days covers long weekends. I will change it.",
    });
    expect(replies.find((item) => item.author === "roughdraft-user")).toMatchObject({
      parentId: "c1",
      text: "Roughdraft reviewer: five days is fine.",
    });
    expect(replies.find((item) => item.author === "muse-agent")).toMatchObject({
      parentId: "c2",
      text: "Muse reviewer: agreed, add the SCA step.",
    });
    expect(end.comments.c2).toMatchObject({ block: "notify", target: "paragraph" });
    expect(end.suggestions.s1).toBeDefined();
    expect(end.answers).toMatchObject({ window: "7 days", decision: "ship" });
    expect(end.review).toMatchObject({ status: "done-reviewing", reviewer: "muse-agent" });
  });
});
