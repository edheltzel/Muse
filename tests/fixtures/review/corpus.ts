export const RFM_FIXTURE_CORPUS: Record<string, string> = {
  adjacentComments:
    'A {==word==}{>>one<<}{#c1}{>>two<<}{#c2} end.\n\n---\ncomments:\n  c1:\n    by: ed\n    at: "2026-04-28T12:00:00Z"\n  c2:\n    by: ed\n    at: "2026-04-28T12:01:00Z"\n',
  allSuggestions:
    '{++add++}{#s1} {--drop--}{#s2} {~~a~>b~~}{#s3}\n\n---\nsuggestions:\n  s1:\n    by: ed\n    at: "2026-04-28T12:00:00Z"\n  s2:\n    by: ed\n    at: "2026-04-28T12:00:00Z"\n  s3:\n    by: ed\n    at: "2026-04-28T12:00:00Z"\n',
  legacyAttributes:
    'Text {>>note<<}{id="c1" by="ed" at="2026-04-28T12:00:00Z"} and {++x++}{id="s1" by="ed" at="2026-04-28T12:00:00Z"}.\n',
  multiParagraphComment: "{>>abc\n\ndef<<}{#c1}\n",
  inlineCode: "Use `{>>no<<}` but {>>yes<<}{#c1}.\n",
  fenced: "```md\n{>>no<<}\n```\n\n{>>yes<<}{#c1}\n",
  unicode: "{==好==}{>>🍀<<}{#c1}\n",
  unclosed: "{++open and {>>fine<<}{#c1}\n",
};
