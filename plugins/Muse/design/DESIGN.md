# Muse design system: Poncho

Muse pages use [Poncho](https://github.com/edheltzel/Poncho) as their design system. Sections 1 to 8 are Poncho's `DESIGN.md`, word for word. Section 9 is the Muse skin. The pattern code is a copy of Poncho's `patterns/` in [`patterns/`](patterns/README.md); `poncho-source.json` records which Poncho commit it came from.

## Trust boundary

`.mdx` is code. The Poncho renderer compiles it and runs it in Bun at build time, with the full permissions of the person who runs Muse: an `import` or a `{...}` expression can read files, spawn processes or reach the network. The component map is not a sandbox, and the page CSP only protects the browser, not the build. Render only `.mdx` you would run as a script.

The component check covers JSX, not JavaScript. Every JSX name in an `.mdx` file, in the document or inside `{...}`, must be a registered Muse part or an HTML tag, and no import or export may bind a part's name. A function call written in an expression, such as `React.createElement(...)` or the compiler's own `_jsx(...)`, is not checked. The check keeps honest documents correct; it does not make untrusted `.mdx` safe.

`.md` is data. It is compiled as plain Markdown, with no imports, no exports and no expressions, so `{...}` stays text and raw HTML is dropped. The suffix decides, in any letter case; every other suffix is refused before anything is written.

Every Muse page uses this design. The Poncho renderer (`render-page.ts`) renders the Poncho parts directly; the plan renderer (`render.ts`, which still owns review controls, Mermaid and the older plan parts) draws with the same tokens and fonts. `plugins/Muse/DESIGN.md` is the short shipped fallback that points here.

## 1. Principles

- **Paper and ink.** Two colours carry the page: a warm paper and a near-black ink. One accent, used for moving parts and markers, never for body text.
- **Lines, not shadows.** Structure comes from 1px rules. Ink rules mark sections, soft rules mark rows. The only shadow is a hard offset block on hover and on paper cards.
- **Square.** Corner radius is 2px everywhere.
- **Two voices.** A tight sans for words, a mono for data, labels, numbers and code.
- **Big, tight headlines.** Display type scales with the viewport and is set tight and short.
- **Numbered sections.** Every landing section has a mono number, a display title and a short lede.
- **One original drawing per project.** The hero art is drawn for that product from that product's own objects. It is never shared between projects.
- **Motion explains.** Animation shows how the product works. It stops off screen and under reduced motion.

## 2. Tokens

Names are fixed. Values come from the Skin. Source: `patterns/tokens.css`.

| Token | Role |
| --- | --- |
| `--page` | Page background (paper) |
| `--ink` | Text, strong rules, primary button fill |
| `--muted` | Secondary text, eyebrows |
| `--line` | Soft rules, row dividers, panel borders |
| `--edge` | Stronger soft border: inputs, keys |
| `--surface` | Panel background |
| `--panel` | Raised paper: inputs, cards |
| `--soft` | Ink at 6 to 8 percent: quiet fills, offset shadows |
| `--dot` | Dot grid colour |
| `--stop` | Danger and errors only; the blocked status |
| `--ok`, `--warn`, `--info` | Status marks only: done, at risk (amber in light, yellow in dark), in review. Always beside a printed word, never as text colour |
| `--accent` | Moving parts and markers in art. Not for body text |
| `--gutter` | `clamp(16px, 3.2vw, 44px)` |
| `--column-max` | `1440px` |
| `--section-space` | `clamp(52px, 6vw, 96px)` |
| `--stack` | `clamp(36px, 5vw, 64px)`, space between blocks in a section |
| `--r` | `2px` |
| `--ease-out`, `--ease-snap` | `cubic-bezier(.16,1,.3,1)`, `cubic-bezier(.3,1.4,.5,1)` |
| `--t-fast`, `--t-base`, `--t-enter`, `--t-data` | 140ms, 180ms, 420ms, 600ms |

Dark mode is `:root[data-theme="dark"]` and redefines colour tokens only. The theme is set before paint by an inline script that reads `localStorage["<project>-theme"]` and falls back to the system setting.

### Mapping for sites that keep older names

| This system | Atlas landing pages (GAP, Recall, Ecko, DoSkills) | Atlas docs theme |
| --- | --- | --- |
| `--page` | `--bg` | `--nb-background` |
| `--ink` | `--text` | `--nb-foreground` |
| `--muted` | `--t2`, `--t3` | `--nb-muted-foreground` |
| `--line` | `--b2` | `--nb-border` |
| `--edge` | `--b3` | `--nb-border-strong` |
| `--surface` | `--s1` | `--nb-card` |
| `--accent` | `--acc` | `--nb-brand` |
| theme attribute `data-theme` | `data-theme` | `data-mode` |

## 3. Type

| Style | Class | Size | Weight | Leading | Tracking |
| --- | --- | --- | --- | --- | --- |
| Hero headline | `.display-1` | `clamp(56px, 12.5vw, 196px)` | 700 | 0.97 | -0.058em |
| Section title | `.display-2` | `clamp(40px, 7vw, 104px)` | 680 | 0.9 | -0.055em |
| Closing line | `.display-3` | `clamp(28px, 3.4vw, 48px)` | 680 | 0.95 | -0.05em |
| Cell title | `.cell h3` | 22px | 640 | 1.2 | -0.035em |
| Lede | `.lede` | `clamp(17px, 1.5vw, 21px)`, max 46ch | 400 | 1.375 | 0 |
| Body | `body` | 15px | 400 | 1.55 | 0 |
| Eyebrow | `.eyebrow` | 11.5px mono, uppercase | 500 | 1.55 | 0.14em |
| Data | `.num`, `.mono` | mono, tabular numbers | 600 | | -0.02em |

Headings use `text-wrap: balance`, paragraphs `text-wrap: pretty`. Ledes stay under 52 characters wide.

## 4. Layout

- **Column**: `.column` centres content, max `--column-max`, side padding `--gutter`.
- **Section**: `.section` gives `--section-space` top and bottom; blocks inside are `--stack` apart.
- **Breakpoints**: 40rem (two columns), 48rem (section head splits, hero row splits), 64rem (four columns, header nav shows).
- **Phone**: restack, never shrink. Grids go to one column, the header nav hides, the hero buttons wrap under the lede.
- **Joined grids**: cells share 1px ink lines (`.cells`), not gaps and cards.

## 5. Page skeleton

Every landing page uses this order.

1. **Header** (`.site-header`): sticky, ink bottom rule, blurred paper. Wordmark left, section tabs centre (64rem and up), theme toggle and one primary action right.
2. **Hero** (`.hero`): dot field behind; eyebrow, `.display-1` headline of two short lines, then a row with the lede left and two buttons right (primary, then "How it works"); the project's hero art below at up to 1240px.
3. **Numbered sections** (`.section` + `.section-head`): `01` to `0N`, each with an id that the header tabs link to. The first is always "How it works" and uses a four-cell grid.
4. **Proof sections**: one idea each, shown with a live or real example of the product rather than a claim.
5. **Safety or trust section**: a cell grid marked `§1` to `§N`.
6. **Closing** (`.closing`): ink rule, one `.display-3` line, the primary action again.
7. **Footer** (`.site-footer`): ink rule, wordmark left, one line of muted text right.

Docs pages, where a project has them, keep their own docs layout but take the tokens through the mapping in section 2.

## 6. Components

All in `patterns/patterns.css`.

| Pattern | Classes | Rule |
| --- | --- | --- |
| Buttons | `.btn`, `.btn-primary`, `.btn-quiet`, `.btn-danger`; sizes `.btn-sm` 30px, default 38px, `.btn-lg` 48px; `.btn-icon` | One primary per view. Hover lifts 1px with a 3px hard offset shadow. Touch targets at least 40px on phones. |
| Tabs and toggles | `.tab`, `.toggle` | Current tab has a 2px ink underline; state lives in `aria-current` and `aria-pressed`. |
| Section head | `.section-head`, `.eyebrow--ink`, `.display-2`, `.lede--sm` | Ink rule above, number in a 120px left column from 48rem. |
| Cell grid | `.cells`, `.cells--2`, `.cells--4`, `.cells--split`, `.cell` | 1px ink lines between cells. Mono index top left, optional glyph top right. |
| Tags | `.tags`, `.tag`, `.tag--ink` | Ink outline; one filled tag for the item that matters. |
| Panels | `.panel`, `.panel-flush`, `.rows` | Soft border on `--surface`. Linked panels lift 2px on hover. |
| Paper card | `.paper-card`, `.callout`, `.stamp` | For things that are documents: receipts, results, labels on art. |
| Data | `.table`, `.chip`, `.kbd`, `.num`, `.meter`, `.tile` | Mono, uppercase table heads with an ink rule. |
| Forms | `.input` | Ink border on hover and focus, soft offset shadow on focus. |
| Backdrop | `.dots`, `.dots-fade` | Hero only. |

Document components live in `patterns/document.css`, with React (`react/document.tsx`) and Astro (`astro/*.astro`) wrappers that render on the server. Their classes start with `doc-`.

| Component | Classes | Rule |
| --- | --- | --- |
| Prose | `.doc` | Wraps markdown. Text measure stops at 70ch; blocks use the full column. Resets the figure counter. |
| Callout | `.doc-callout[data-tone]` | Tones `note`, `tip`, `warn`, `stop`. The tone word is printed, so colour is never the only signal. |
| Figure | `.doc-figure` | Caption below, "Figure N" from a counter or a set number. |
| Table | `.doc-table` around `.table` | Scrolls sideways inside a focusable, labelled region. Numbers align right. A cell can hold a status chip. |
| Status chip | `.doc-chip[data-tone]` | Tones `ok`, `warn`, `info`, `stop`, `neutral`. The label is required and printed in ink, and may not be only whitespace, control or invisible characters; long labels wrap inside their container; each tone has its own glyph shape, hidden from screen readers. Tone marks reach 3:1 and the label 4.5:1 in both themes. |
| Code and diff | `.doc-code`, `.doc-diff` | File name and language on top. Highlighted lines use `mark`; diff lines use `ins` and `del`. No syntax colours. |
| Tabs | `poncho-tabs.doc-tabs`, `.doc-tab` | Without JS every panel shows with its label. `patterns/tabs.js` turns them into a tablist. |
| Steps | `.doc-steps`, `.doc-step[data-status]` | Numbered boxes joined by a line. Done is filled, current has the accent shadow, status is printed. |
| File tree | `.doc-tree` | Nested lists with guide lines. Folders end in a slash. |
| Chart | `.doc-figure.doc-chart[data-kind]` | Bar or line, drawn as SVG on the server. One image with a title and a written summary; values printed on the chart; series differ by line style and marker shape, or by bar fill, and the key names them in words; the same numbers sit in a table behind "Show the data as a table". At most 4 series. Margins and spacing come from the text they hold; a crowded line chart grows wider and scrolls instead of overprinting, crowded bar ticks keep the minimum, zero and maximum labels (widening the chart if needed) and then every k-th label that fits, and equal end values stack with names that keep each series' own words. Values print exactly as given (exponent form when very small) unless `decimals` (0 to 20) is set; only tick labels are rounded to clean steps; sizes outside 1e-15 to 1e15 are refused. |
| Timeline | `.doc-timeline`, `.doc-event[data-status]` | Dated events in order. ISO dates use `time datetime`. The status word is printed. |
| Stats | `.doc-stats`, `.doc-stat[data-tone]` | Mono values in ink-lined cells. An optional tone adds a top bar in the tone colour and a status chip with a word (`status`, or OK, Warning, Info, Problem, No status), so the tone never rests on colour alone; a trend prints its word (Up, Down, Flat) after a hidden arrow. |

## 7. Motion and sound

- **Interface**: 140ms for buttons and inputs, 180ms for panels and entering bars, 420ms with `--ease-snap` for items arriving, 600ms for data bars. Always `--ease-out` unless stated.
- **Hero art**: driven by one `requestAnimationFrame` loop that writes transforms; no layout properties animated. Belts and conveyors move at linear speed; things that fall, settle or get pushed use eased or gravity curves.
- **Off screen**: the loop stops when the art leaves the viewport and resumes when it returns.
- **Reduced motion**: the loop does not run. The art shows one static, readable frame. CSS animations and hover transitions are off.
- **Sound**: off by default. It starts only after the visitor presses a labelled sound button, uses Web Audio with short synthesized cues, and stays silent when the tab is hidden.
- **Controls**: looping art has a pause and play button. Any button on the art is a real button with `aria-pressed`, at least 40px tall.
- **Accent**: moving parts, lamps and markers in the art use `--accent`.

## 8. Accessibility and checks

- Focus ring: 1.5px ink outline, 3px offset, never removed.
- Hero art has one `aria-label` that describes what it shows; decorative layers are `aria-hidden`.
- Sections are labelled by their heading id.
- Every document block root has an `id` equal to its `data-block-id` and a `data-block` kind. Pass an explicit `id` when a link or review comment must survive edits to the text.
- Document blocks work without JavaScript. Run axe on the page in light and dark, with and without `tabs.js`.
- Before shipping a page: screenshots at 375, 768 and 1280 wide in light and dark, plus reduced motion; no overflowing text; no overlapping boxes. Mail Clerk does this with Playwright in `tests/e2e/layout.spec.ts`.

## 9. Skin: Muse

Plain Poncho. Muse adds no palette, no fonts and no accent of its own.

| Item | Value |
| --- | --- |
| Paper and ink, light | Poncho default: `#f3f1ea`, `#121210` |
| Paper and ink, dark | Poncho default: `#0d0d0c`, `#eceadf` |
| Muted | Poncho default |
| Stop | Poncho default |
| Accent | Poncho default |
| Words | Poncho default (`Inter Tight`, then system sans) |
| Data | Poncho default (`JetBrains Mono`, then system mono) |
| Theme key | `muse-theme` |
| Hero art | None. Muse pages are documents |
| Headline device | None |
| Sound | None |
| Voice | Plain, short sentences. The author's words, not Muse's |

Muse-only parts (review marks, threads, questions, approve) use `muse-*` classes built on these tokens. They never add a colour.
