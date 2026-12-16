# Roughdraft Flavored Markdown (RFM 0.2), vendored

Copied from [Lex-Inc/roughdraft](https://github.com/Lex-Inc/roughdraft) at commit `686919e` (2026-06-19), by Nathan Baschez, under the MIT licence in `LICENSE`.

| Path here | Upstream path |
| --- | --- |
| `src/index.ts` | `packages/rfm/src/index.ts` |
| `src/index.test.ts` | `packages/rfm/src/index.test.ts` |
| `spec/` | `docs/spec/` (spec, JSON schema, fixtures) |

Local changes:

- `src/index.test.ts`: imports from `bun:test` instead of `vitest`.
- `src/conformance.test.ts` (new): runs `spec/fixtures/*.json` through the validator and review index. The two fixture files store their markdown on one line with literal `\n` text; `decodeFixtureMarkdown` turns that into newlines only for a source with no real newline, so multi-line markdown with a literal `\n` is never changed.

Muse keeps the spec title and version (RFM 0.2) and never renames `comments:` or `suggestions:`. Muse-only data goes in extra endmatter keys, which RFM preserves.
