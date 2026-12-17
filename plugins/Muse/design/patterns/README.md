# Pattern library

Shared building blocks for every project website. Plain CSS first, so the same classes work in Next.js, Astro or a static page. Rules and reasons live in [`DESIGN.md`](../DESIGN.md). Open [`index.html`](../index.html) to see every pattern rendered. Header graphics are covered in [`GRAPHICS.md`](../GRAPHICS.md).

## Files

| File | What it is |
| --- | --- |
| `tokens.css` | Colour, type, spacing and motion tokens, light and dark. The only file a project re-skins. |
| `patterns.css` | Layout and component classes. No framework, no Tailwind needed. |
| `tailwind.css` | Optional. Imports both files and exposes the colours to Tailwind v4 (`bg-page`, `text-ink`, `border-line`). |
| `react/patterns.tsx` | `SiteHeader`, `Hero`, `Section`, `Cells`, `Closing`, `SiteFooter`, `themeScript` for Next.js. Server components, no client code. |
| `react/iso.tsx` | Isometric drawing kit for hero art: `project`, `Block`, `FrontText`, `TopText`, `SideText`, `Hatch`, `viewBoxFor`. Draw your own art with it; see `GRAPHICS.md`. |
| `document.css` | Document components: prose, callout, figure, table, code, diff, tabs, steps, file tree, stats. Load after `patterns.css`. |
| `document.ts` | Shared prop types and `blockId` for the document components. |
| `react/document.tsx` | `Doc`, `Callout`, `Figure`, `Table`, `Code`, `Diff`, `Tabs`, `Tab`, `Steps`, `Step`, `FileTree`, `Stats`, `Stat`, `StatusChip`, `Chart`, `Timeline`, `Event`. Server components, no client code. |
| `astro/*.astro` | The same landing pieces and document components for Astro, using slots. |
| `tabs.js` | Optional deferred classic script (no imports) that turns `poncho-tabs` into a keyboard tablist. Pages work without it. |
| `VERSION` | The Poncho version this copy holds. |

## Adopt in Next.js

1. Copy `patterns/` from Poncho into the project as `src/design/patterns`, so the default `@/*` alias (`src/*`) resolves `@/design/patterns/react/document`. Without a `src` folder, copy to `design/patterns` and map `@/*` to the project root.
2. In `src/app/globals.css`: `@import "tailwindcss";` then `@import "../design/patterns/tailwind.css";`. Without Tailwind, import `tokens.css` and `patterns.css` from `design/patterns`.
3. Load the two fonts with `next/font` as the variables `--font-words` and `--font-data` on `<html>`.
4. Put `<script dangerouslySetInnerHTML={{ __html: themeScript("<project>-theme") }} />` in `<head>` and `suppressHydrationWarning` on `<html>`.
5. Build the landing page from `react/patterns.tsx` in the order `DESIGN.md` section 5 gives.

## Adopt in Astro

1. Copy `patterns/` from Poncho to `src/design/patterns`.
2. Import `tokens.css` and `patterns.css` from `src/design/patterns` in the base layout frontmatter, or `tailwind.css` from the Tailwind entry file.
3. Load the fonts (Astro fonts API or `@fontsource`) and set `--font-words` and `--font-data` on `:root`.
4. Put `<ThemeScript storageKey="<project>-theme" />` in `<head>`.
5. Build the landing page from `astro/*.astro`.

## Document pages

Docs pages and Muse use the document components. Load `document.css` after `patterns.css` (the Tailwind entry already does). Render on the server: React with `renderToStaticMarkup` or as server components, Astro as usual. For tabs, load `tabs.js` as a deferred classic script, not a module. A module script is blocked when the page is opened from `file://`. The script is wrapped in a function, so it adds no globals and is safe to load twice.

- Next.js and Astro: neither publishes `src/design`, so copy `tabs.js` into `public/design/patterns/` (or bundle it) and use the hosted URL: `<script defer src="/design/patterns/tabs.js"></script>`.
- Plain HTML opened from `file://`: use a path relative to the page, such as `<script defer src="design/patterns/tabs.js"></script>`. A root path like `/design/patterns/tabs.js` resolves to the filesystem root and loads nothing.

With MDX, render the compiled content as `<Content components={{ Callout, Figure, Table, Code, Diff, Tabs, Tab, Steps, Step, FileTree, Stats, Stat, StatusChip, Chart, Timeline, Event }} />`, importing them from `react/document.tsx`.

Every block root carries `id`, `data-block-id` and `data-block`. Without an `id` prop the id is a hash of the block kind and its own text props, built by `blockSeed` in `document.ts` so React and Astro give the same id. A callout hashes only its tone and title; body content is never hashed. Two untitled callouts with the same tone therefore collide: call `assertUniqueBlockIds(html)` on rendered pages in development and tests, and it throws and asks for an explicit id. Muse always passes explicit ids. A figure with `number` sets the counter, so later figures continue from it.

### Chart known limits

- Series names that are spelled differently but look the same (`Café` in NFC and in NFD) can give end labels that look identical; they are not numbered apart.
- Labels made of keycap or flag emoji (`1️⃣0️⃣`, a run of `🇺🇸`) can clip on the left at narrow widths, because their width is under-estimated.
- Without `Intl.Segmenter`, labels are split by code point, so truncating a long emoji label can cut a joined emoji in half.

## Re-skin a project

Change values in `tokens.css` only: the paper and ink pair, `--accent`, and the two font variables. Keep the token names. Never edit `patterns.css` per project; a pattern that needs to change, changes here for everyone.

## Adopters

Mail Clerk (the source of the extraction) and DoSkills hold copies under `design/patterns`. A change here is copied outward to them. Each copy keeps `VERSION`, so a site shows which Poncho it holds.
