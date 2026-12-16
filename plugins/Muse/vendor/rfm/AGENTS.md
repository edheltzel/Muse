# plugins/Muse/vendor/rfm

Vendored Roughdraft Flavored Markdown 0.2 core. See `NOTICE.md` for source and local changes, `LICENSE` for the MIT terms.

- Do not edit `src/index.ts`, `spec/` or the upstream test file beyond the changes listed in `NOTICE.md`. Fix Muse behavior outside this folder.
- Never rename `comments:` or `suggestions:`. Muse-only data goes in extra endmatter keys.
- Run `bun test plugins/Muse/vendor/rfm`. `vite.config.ts` excludes this folder from the formatter so the upstream bytes stay as copied. The review-layer lift for MDX lives in `plugins/Muse/skills/do-muse/tools/interactive-plan/review-layer.ts`; its tests are `tests/review-layer.test.ts`.
