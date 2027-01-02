# DESIGN.md — UI guidelines

Lo-fi wireframes (phone, desktop light, desktop dark, new-player states) live on the "Turing Trap lo-fi wireframes" design canvas. This file is the source of truth for tokens and rules.

The pages follow the "WitCheck" design in Google Stitch (Dec 2026), apart from the differences listed in DECISIONS.md.

## Look

A puzzle game, not an AI product: simple line drawings, one accent colour, big readable scores, and controls that look like keys. Avoid neon, glows, gradients and robot imagery.

The **human side always uses the accent colour** (tug-of-war fill, wins, share squares) so players see at a glance who is winning.

**Dark is the default theme**, whatever the system prefers; the header's toggle switches to light and remembers it (`lib/theme.ts`). Every rule below holds in both.

## Tokens

Defined in `app/globals.css`, mirrored in `lib/design/tokens.ts`, where a test checks their contrast.

| Token | Light | Dark |
|---|---|---|
| `bg` (page) | `#fcf8f9` | `#0e0e0f` |
| `sunken` (boxes inside a card, footer) | `#f6f3f4` | `#131314` |
| `surface` (side cards, options, outline buttons) | `#f0edef` | `#19191b` |
| `raised` (the main card of a page) | `#eae7ea` | `#1f1f21` |
| `field` (inputs, number and key tiles) | `#ffffff` | `#000000` |
| `chip` (hover, pills, the current menu item) | `#e4e2e6` | `#252528` |
| `ink` (text) | `#323235` | `#e7e4e8` |
| `muted` (secondary text) | `#5f5f61` | `#acaaad` |
| `line` (card edges and dividers: decoration only) | `#c5c6d0` | `#313031` |
| `faint` (disabled and empty parts of a figure) | `#c5c6d0` | `#313031` |
| `control` (edges of inputs, options and buttons (3:1)) | `#7b7a7d` | `#767578` |
| `dash` (dashed edges of empty states) | `#7b7a7d` | `#767578` |
| `accent` (humans, wins, links, selected edges) | `#1d4ed8` | `#93c5fd` |
| `accent-soft` (selected option, accent badges) | `#dbeafe` | `#1e40af` |
| `accent-soft-fg` (text on `accent-soft`) | `#1e3a8a` | `#eff6ff` |
| `btn` (filled buttons and won tiles) | `#1d4ed8` | `#93c5fd` |
| `btn-fg` (text on `btn`) | `#ffffff` | `#172554` |
| `btn-lip` (lower edge of a filled button) | `#1e3a8a` | `#1e40af` |
| `danger` (form errors, always with words) | `#ba1a1a` | `#ffb4ab` |

`muted` text fails on dark `accent-soft`: use `accent-soft-fg` there. `line` is too faint to be the only edge of a control: use `control`.

Type: **Plus Jakarta Sans** (`font-display`: headings, scores, logo), **Rubik** (`font-sans`: everything else), **Red Hat Mono** (`font-mono`: labels, numbers, raw replies). **Space Grotesk** is loaded only for the words inside puzzle drawings, so they look as they always have. Sizes have their line height built in: `micro` 12, `eyebrow` 12, `small` 14, `body` 16, `lead` 18, `h2` 22, `metric` 24, `h1` 28, `display` 30 (40 from 768 px), `score` 40. `eyebrow` as a utility is the small uppercase label in mono.

Radii: `small` 6, `tile` 10, `card` 14, `panel` 18 px. Borders: 1 px.

**Keycap**: buttons, options and tabs have a 3 px lower edge and go down 2 px when pressed (`@utility keycap`). Tiles that cannot be pressed have no lower edge, except the boss mark.

## Brand

- Logo text: **WitCheck** in camel case (prevents reading "witch-eck"). Never all caps.
- Mark: a **W drawn as two check marks**, white on a blue (`#1D4ED8`) rounded tile, in both themes. One source: `lib/brand.ts`, used by the header (`BrandMark`, 32 px beside the wordmark), the favicon (`app/icon.svg`) and the Apple touch icon (`app/apple-icon.png`, full-bleed: iOS rounds it). After changing the mark, run `pnpm brand:icons`; a test fails until the icon files match.
- Smallest size 16 px (browser tab). Keep at least a quarter of the tile's width clear around it, and never recolour, outline or put it on the accent blue itself.
- Game label: **Turing Trap #N**.
- Desktop tagline: *Can you outwit today's AI?*

## Layout rules

- Phone first (390 × 844 reference). Above the fold on Home: boss card, Humans vs AI score, Play button.
- Desktop: 1120 px container (`max-w-page`) and a 12-column grid, split 7/5 on most pages; one column below 1024 px.
- Every page but a round uses `PageShell`: a sticky one-row header (60 px; menu button below 1024 px, tagline from 1200 px), the page, and a footer with the other links.
- A round has its own header: quit and theme, the five-round track, and your points vs the boss. The track gets its own row below 1024 px. No menu, no footer, and never the par.
- No page scrolls sideways from 360 px up.
- Results and Share are separate screens on phone and merged on desktop.

## Components

- Boss card ("AI" mark, "The AI boss", tier, "par hidden"; the model's own mark and name when models take turns)
- "Which AI is it?" (a button with +/− that opens the model's name, maker, strength and a link to how it was run, in place; on home, results and shared results, never during a round)
- Score headline (Humans vs AI, all-time games won)
- Tug-of-war bar (today)
- Round header (quit, 5-segment scorecard, "you vs the boss" strip with your points only; no timer)
- Answer option (key badge + label; selected = accent border + `accent-soft` fill)
- Results row (round, won or lost, boss runs; opens to the answers, and the raw replies load on demand). Round 5 starts open
- Round tiles (R1–R4 and ×2, filled = won) and the week card (one dot per day, your rank)
- Days list (filters with counts, and rows that open; each row has a visible link to its day)
- Field (label, hint, error; a character count for long texts that is read with the field but is not a live region)
- Share card (title, score, two rows of 5 squares: filled = solved, outlined = missed)
- Stat tile (value + label)
- Empty state (dashed border, one sentence, one action)

## Accessibility

- WCAG 2.2 AA contrast in both themes.
- Touch targets ≥ 44 px (Apple HIG).
- Real `<button>`, `<a>`, `<label>`; icon-only buttons have `aria-label`.
- Keyboard play: 1–3 selects, Enter locks in.
- Never colour alone: share squares are filled vs outlined; results say "Won"/"Lost".
- Respect `prefers-reduced-motion`: the shell game still plays, slower and in straight lines; it plays once, with no replay (DECISIONS.md).

## Libraries

Tailwind CSS, shadcn/ui (Radix), CSS and the Web Animations API (animations), SVG generated in code for puzzles, `next/og` for share images.

## Content rules

- Daily quote: one line, always with a verified source link. Many "computer" quotes are misattributed.
- No invented numbers. Hide small counts (e.g. "players today") until they pass a threshold.
- New players see an empty state, never rows of zeros.
