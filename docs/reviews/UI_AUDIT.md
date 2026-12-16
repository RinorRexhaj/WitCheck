# UI audit: WitCheck / Turing Trap

Date: 2026-12-15. A pass through every player page with Playwright, as a player would. Puzzle answers are left out.

**How it was tested.** A production build (`next start`) against throwaway PGlite databases, never Supabase: one with ten days of real puzzles and fake boss runs, one with no days at all, and one with the seed for the e2e tests. Pages were checked at 360, 412, 768 and 1280 px in light and dark. Full five-round games were played right, wrong and mixed, one of them with reduced motion, and a 20-puzzle playtest at 360 px and 1280 px. A script checked every page and game state for console errors, hydration errors, failed requests, rendered contrast, off-screen or clipped text, targets under 44 px and layout shift; the screenshots were then looked at by eye. A second pass ran in `next dev`, which names invalid HTML that a production build only reports as an error number.

Severity: **high** blocks or misleads a player, **medium** looks broken or breaks a project rule, **low** is polish.

## Fixed

| # | Page, size, theme | What was wrong, and how to see it | Severity |
|---|---|---|---|
| 1 | `/`, `/play`, `/pilot`; all sizes, both themes | **The words on Play and Lock in were invisible** (contrast 1.00:1; Lock in after choosing an answer). The class merge didn't know our text sizes, took `text-lead` for a colour and dropped the real one. `lib/utils.ts` now knows every custom size, radius and animation, a test compares the list with `globals.css`, and ESLint refuses the bare `cn` package. | High |
| 2 | `/results`, `/play` reveal; all | **Invalid HTML on grid rounds** (`<div>` inside `<p>` and `<button>`). Reloading `/results` gave React error #418. Grid pictures are now spans, which also fixes the answer options. `/days/[n]` was already valid. | High |
| 3 | `/s/[id]` and its preview image, on the day itself; all | **The boss's hidden squares were drawn as misses.** The legend says "outlined = missed", so a hidden boss looked like it had missed all five. They are now dashed with a "?", as DECISIONS (2026-12-08) says. | High |
| 4 | Share preview image | A long boss name pushed the last square off the image. The name now wraps. Try a name of about 40 characters. | Medium |
| 5 | `/` with a streak, `/results`; 360 px | The header broke onto two rows. The word "Streak" (still read out) and the "Today's results" label give way on phones under 400 px. | Medium |
| 6 | Any page change; all | **Ghosted text:** the old and new pages were readable on top of each other mid-fade, worst from a scrolled page. The old page now goes at once and the new one fades in, once, with the header still. | Medium |
| 7 | `/roster`, new player; all | "0–0, 0, 0 days" for someone who has never played, which DESIGN.md rules out. The tiles appear with the first record. | Medium |
| 8 | `/roster` All-time; phone | "– humanity won · 2 games" showed a dash and a small count. Phones now say "Too few games yet" or "No games yet", like the desktop table. | Medium |
| 9 | `/`, no boss today; all | "Today vs today's boss: results after…" now reads "Today: results after…". **Production shows this state now.** | Medium |
| 10 | `/play` reveal; all | The right answer had a dark border around the accent one, because two border colours competed. | Medium |
| 11 | `/play` reveal, grid rounds; all | The boss's usual wrong answer was drawn at full size and pushed the button down. It is now a thumbnail, as on the results. | Medium |
| 12 | Site header; desktop and phone | Links were 17 px tall and the logo 28 px. All are now 44 px (rule 7). | Medium |
| 13 | `/play` reveal; all | The other options faded to 3.3:1; they now pass 4.5:1. The "×2" label was 4.45:1 and the "/" in the results header 3.1:1. | Low |
| 14 | `/play` reveal; 360 px | "0 of 3 runs right" broke over two lines. The report link also sat between two lines about the boss; it now comes last. | Low |
| 15 | Share card, `/results`; phone | The card title and boss name wrapped side by side in two narrow columns, and the results headline left "5.5" alone on a line. | Low |
| 16 | `/days/[n]`; all | The button said "Play today's". It now says "Play today's rounds", as elsewhere. | Low |
| 17 | `/suggest`; all | The consent line above the button started with a placeholder tag, "[CHECK WORDING]". The owner approved the sentence as it was, so only the tag is gone. | High |
| 18 | `/` before five finished games; all | The Humans vs AI card was three dashes and an empty bar. It now says "Too early to call" and when the score starts. The "Early days" box lower down said the same thing, so it waits for the numbers too. Fixed in a follow-up pull request. | Medium |
| 19 | `/play` reveal, `/results`, `/days/[n]`; all | An answer that is a number ran into its key number: option "2" on key 1 showed as "1 · 2". The key is now a small box, as on the options, and screen readers hear "option 1: 2". The boss's run lines use it too. Fixed after the audit. | Medium |
| 20 | `/results`, `/play`, `/share`, `/s/[id]`, error and not-found pages, playtest; 1024 px and up | Page headings stayed at 24 to 32 px where others grow to 36 px. All match now. `/play` without a boss, the error page and the playtest's start and end have the site header; only a round being played goes without. Fixed after the audit. | Low |
| 21 | `/play` round 5; 360 px | "Double points" was said twice and wrapped. Only the badge says it now. Fixed after the audit. | Low |
| 22 | `/rules`, run lines, `/feedback`; all | Dates came in two styles. Days read "Tue 15 Dec" everywhere, and run records "15 Dec 2026", with the year because they are read long afterwards. Fixed after the audit. | Low |
| 23 | `/rules`; phones | The "Bosses so far" table was cut off. Phones get cards, as on the roster. Fixed after the audit. | Low |
| 24 | `/s/[id]` on the same day; all | "Can you beat 0 against…?" is now "Can you score against…?". A perfect 6 asked the impossible too, and is now "Can you match 6…?". Fixed after the audit. | Low |
| 25 | `/`; all | The links at the bottom now include "Stump the AI". Fixed after the audit. | Low |

## Proposed, in order of value

None of these is changed yet.

| # | Page, size, theme | What is wrong, and how to see it | Suggestion | Severity |
|---|---|---|---|---|
| 1 | `/play`, gear puzzles with a bolted gear; all | **The "bolted" label runs into the gears** (R1 in UX_REVIEW.md), and some figures leave empty space below them on phones. | Move the label and crop the drawing. Models see the same picture, so this needs new runs. | Medium |
| 2 | `/days/[n]`; all | **The answer shows straight away**, so a visitor can't try an old puzzle. Open any finished day. | Let visitors open each answer. Touches the archive decision (2026-12-11). | Medium |

## Checked, no problem found

- Keyboard play (1–3, Enter) through full games, and a visible focus outline on every stop on six pages.
- The shell game at normal speed and with reduced motion.
- Lock-in errors (offline, server error, day over, too fast), form errors, the thank-you message and the daily limit.
- Empty states, unknown pages, unknown share links and unknown days.
- A 40-character boss name: it wraps, or is cut with "…" in the round header and the reveal.
- No page scrolls sideways at any size. No layout shift above 0.05.

## Left as they are

| Page, size, theme | What and why | Severity |
|---|---|---|
| `/feedback`, `/results`, `/days/[n]`; all | Links inside a sentence ("Suggest it here", "Rules of engagement") are under 44 px. WCAG exempts them, and padding them would break the line. | Low |
| `/play` round 5; all | The "×2" on the current round's marker dips to about 3.5:1 as it pulses. The badge below says the same in full contrast. | Low |

## Not checked

- Real phones, Safari and Firefox: this was Chromium only, with emulated phone sizes.
- A screen reader.
- The phone's own share sheet, which headless Chromium doesn't have.
- Vercel Analytics: its script only exists on Vercel, so it gives a 404 locally.
