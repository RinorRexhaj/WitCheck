# DESIGN.md — UI guidelines

Lo-fi wireframes (phone, desktop light, desktop dark, new-player states) live on the "Turing Trap lo-fi wireframes" design canvas. This file is the source of truth for tokens and rules.

## Look

A puzzle game, not an AI product: lots of whitespace, simple line drawings, one accent colour, big readable scores. Reference point: NYT Games. Avoid neon, glows, gradients and robot imagery.

The **human side always uses the accent colour** (tug-of-war fill, wins, share squares) so players see at a glance who is winning.

## Tokens

| Token | Light | Dark |
|---|---|---|
| `bg` | `#F4F4F2` | `#121212` |
| `surface` | `#FFFFFF` | `#1C1C1E` |
| `ink` (text, strong borders) | `#1A1A1A` | `#EDEDEA` |
| `muted` (secondary text) | `#5E5E5E` | `#A3A3A0` |
| `line` (card borders) | `#1A1A1A` | `#D8D8D4` |
| `faint` (dividers) | `#D6D6D2` | `#3A3A3C` |
| `accent` (humans) | `#2F5BD3` | `#86A6FF` |
| `accentSoft` (selected option) | `#E8EEFB` | `#1E2A4A` |
| `button bg / fg` | `#1A1A1A` / `#FFFFFF` | `#EDEDEA` / `#121212` |

Type: **Space Grotesk** (headings, scores, logo), **Inter** (UI text), **JetBrains Mono** (raw model responses). Radii: 10–20 px. Borders: 1.5 px.

## Brand

- Logo text: **WitCheck** in camel case (prevents reading "witch-eck"). Never all caps.
- Mark: a **W drawn as two check marks**, white on an accent-blue (`#2F5BD3`) rounded tile, in both themes. One source: `lib/brand.ts`, used by the header (`BrandMark`, 24–28 px beside the wordmark), the favicon (`app/icon.svg`) and the Apple touch icon (`app/apple-icon.png`, full-bleed: iOS rounds it). After changing the mark, run `pnpm brand:icons`; a test fails until the icon files match.
- Smallest size 16 px (browser tab). Keep at least a quarter of the tile's width clear around it, and never recolour, outline or put it on the accent blue itself.
- Game label: **Turing Trap #N**.
- Desktop tagline: *Can you outwit today's AI?*

## Layout rules

- Phone first (390 × 844 reference). Above the fold on Home: boss card, Humans vs AI score, Play button.
- Desktop: max-width 1200 px container, two columns that wrap to one on narrow windows.
- Results and Share are separate screens on phone and merged on desktop.

## Components

- Boss card ("AI" mark, "The AI boss", tier, "par hidden"; the model's own mark and name when models take turns)
- "Which AI is it?" (a button with +/− that opens the model's name, maker, strength and a link to how it was run, in place; on home, results and shared results, never during a round)
- Score headline (Humans vs AI, all-time games won)
- Tug-of-war bar (today)
- Round header (quit, 5-segment scorecard, "you vs the boss" strip with your points only; no timer)
- Answer option (key badge + label; selected = accent border + accentSoft fill)
- Results table row (round, you, bot runs, modal wrong answer, expand for raw response)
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
