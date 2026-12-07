# UX review: WitCheck / Turing Trap

Date: 2026-12-07. Reviewer: game design and front-end UX pass. Status: **review only, nothing implemented.**

**How this was tested.** I built the app (`pnpm build && pnpm start`) against a throwaway in-memory PGlite database, never Supabase dev. On it I ran migrate, seed and `puzzles:import --approve-all`, then `daily:schedule --date 2026-12-07 --replace-seed --fake-runs 3 --publish`. That gave a real day: physics gears, the altered-classic switches puzzle, a 6-swap shell game, grid recolour and a physics gear ring as the double round.

I played two full runs in the built-in browser:
- phone (375×812) in dark mode, keyboard only;
- desktop in light mode, as a fresh player on a second host.

I opened every page: home (new, returning-finished), `/play` (all four round types), the reveal (right and wrong), `/results` (finished, unfinished), `/share` (with and without a result), `/s/<id>`, `/api/og`, all three `/roster` tabs, `/rules`, and a bad `/s/<id>`.

Some things were checked in code or in the built CSS instead, because the pane can't emulate them: reduced motion, the rate-limit, offline and day-closed messages, and the polling. Each such finding says so.

Boss names in screenshots are `[FAKE LIGHTWEIGHT BOSS]`. Real names will be shorter, so some wrapping noted below will ease. It won't go away for long flagship names.

---

## 1. Summary: the 5 highest-impact changes

1. Rebuild the shell game: reduced motion makes it a frozen picture; add arcs, a Ready start and a cup lift.
2. Make the reveal a beat plus payoff: mark options in place, boss head-to-head, wins that feel different.
3. Reset scroll and focus between rounds; round 5's "Double points" cue was scrolled off-screen.
4. Make the end of run a moment: verdict, score count-up, native share, countdown to the next boss.
5. Stop showing zero and tiny counts (0 – 0, players today, 100 % from n=1); threshold them.

---

## 2. Findings by screen

Effort: **S** under ~1 h · **M** half a day to a day · **L** several days or needs a design decision.

### 2.1 Home

| # | What's wrong or missing | Why it matters | Suggestion | Effort |
|---|---|---|---|---|
| H1 | **Zeros as headlines.** New install: Humans vs AI reads **0 – 0**, "0 bosses beaten by humanity", "0 players today". After one game: "1 – 0", "1 players today", "Today … 100% / 0%". | DESIGN.md says "never rows of zeros" and "hide small counts until they pass a threshold". `players today` has no threshold at all (`app/page.tsx:151`, `lib/home.ts:77`). A 100 % bar from n=1 feels fake to the tech audience. | Use one `MIN_PUBLIC_COUNT` (Slayers already uses 5) for every public tally: headline, tug-of-war, players today, roster all-time, share status. Under it, show "Results appear after the first few games" in the dashed empty-state style. | S |
| H2 | **The empty tug-of-war bar is half filled in the humans' accent** (`tug-of-war-bar.tsx`: `null → 0.5`). | It looks like humans have 50 %. The accent means "humans", so this is a false signal. | When `humansShare === null`, draw an empty track with a centre tick in `faint`, and no accent. | S |
| H3 | **Boss card eyebrow wraps** ("TURING TRAP #340 · TODAY'S BOSS · 2026-" / "12-07"), and the date is ISO. | It's the first line on the page. A broken date looks unfinished. | Drop the date from the eyebrow (the game number already identifies the day), or format it as "Mon 7 Dec" with `white-space: nowrap`. Keep ISO on Rules. | S |
| H4 | **The boss mark is a dashed placeholder square.** | The "vs the AI boss" fantasy depends on the boss having a face. Today the boss is just a name in a box. | Give each tier a simple, non-robot line mark (a generated monogram from the model name, outlined like the puzzles). Keep DESIGN.md's "no robot imagery". A small tier badge ("Lightweight · day 1 of 2") adds ladder progress. | M |
| H5 | **The returning, finished player gets no summary.** The page looks the same before and after playing, except for the button text. | Home is where the "come back tomorrow" pull should live. | Once finished, replace the Play button with a compact result strip: "You 4 – 3 par · beat the boss", the share squares, and "Next boss in 5:12:09". The full button becomes "See today's results". | M |
| H6 | **No live countdown to the next boss.** The text "Back tomorrow at 00:00 UTC" is static. | Countdowns are the standard daily-game retention hook (Wordle, NYT). "00:00 UTC" asks players to do time-zone maths. | The server sends `msUntilReset` (computed from its UTC clock, rule 2). The client only counts that delta down: `tabular-nums`, updated once a second, no live region. At 0 it shows "New boss is here, reload". Also show the local time once: "(01:00 your time)". | S–M |
| H7 | **The streak pill is plain text** ("Streak 1") and only appears in the header. | A streak is the strongest daily hook, and it reads like a nav item. | Add a small flame-free mark (a filled accent dot or a tally), and pulse it once (scale 1 → 1.08 → 1, 320 ms) on the first visit after the streak grows. Under reduced motion it just appears. | S |
| H8 | **The `[DAILY QUOTE]` placeholder sits above the stats**, at display size. | It's the biggest text below the fold, and it's a placeholder. | Hide the whole figure until a verified quote exists. Don't ship the brackets. | S |
| H9 | **Footer links** ("Boss roster · Rules of engagement · How it works") are 13 px inline links, about 18 px tall. | Rule 7 asks for 44 px targets. | Give them `min-h-11 inline-flex items-center`, or turn them into list rows. | S |

### 2.2 Round screen (`/play`): all types

| # | What's wrong or missing | Why it matters | Suggestion | Effort |
|---|---|---|---|---|
| P1 | **Scroll and focus aren't reset between rounds.** After round 4 (a long grid page), round 5 loaded at `scrollY ≈ 85`, so the header, the progress bar and the "Round 5 / 5 · Intuitive physics · **Double points**" line were off-screen. `document.activeElement` was `BODY`. | The double round's only cue was invisible. Keyboard and screen-reader users lose their place on every round (rule 7). | After `router.refresh()` resolves: `window.scrollTo({ top: 0 })`, then focus the round `<h1>` (`tabIndex={-1}`). Under reduced motion it jumps; otherwise it scrolls smoothly over about 200 ms. | S |
| P2 | **No duel framing during play.** The round screen never names the boss, and doesn't show how you're doing. | The "you vs today's AI" fantasy disappears for the whole 2 minutes it matters most. | Add a slim "You vs [Boss]" strip under the progress bar: your running points (e.g. "You 2") and the boss's mark. **Don't show a running boss total.** Summing the per-round pass rates gives the par, which PRODUCT.md hides until you finish. Per-round boss results already appear in the reveal, but a live total makes the par trivial. Owner decision. | M |
| P3 | **Progress segments don't remember outcomes.** The current round is filled the same as finished ones. | Wordle-style dailies show your history as you go, which builds tension toward the last rows. | Segments for finished rounds: filled accent with a ✓ for won, outlined with a ✕ for lost (shape, not colour alone). Current round: an ink outline with a slow 1.2 s opacity breath (static under reduced motion). Round 5 segment: twice as wide, or marked "×2". | S |
| P4 | **Round 5's double points is only in the 12 px uppercase eyebrow.** | The bonus is the run's climax and should feel like one. | Before round 5, show a short interstitial or a banner card: "Final round · double points". It fades and slides in at 320 ms, then the content follows. Mirror it in the progress bar (P3). | S–M |
| P5 | **No feedback on selection.** The border goes from 1.5 to 2.5 px with the accent fill, an instant jump that shifts the content by 1 px. | It feels flat and slightly glitchy. A good tap should feel physical. | Keep the 1.5 px border and add the extra weight as `box-shadow: inset 0 0 0 1px var(--accent)`, which keeps the thicker-border cue without moving layout. Don't switch to a colour-only change: accentSoft on white is about 1.2:1, so the fill alone isn't a cue (rule 7). The key badge turns filled with a ✓ on selection, the project's own filled-vs-outlined pattern. Transition `background-color, border-color, box-shadow` over 120 ms ease-out. On press, `scale(0.98)` for 80 ms. Reduced motion: the state change stays, no scale. | S |
| P6 | **No tension at lock-in.** The text changes to "Saving…" and the reveal swaps in when the server replies, usually under 100 ms. | No anticipation, so the payoff lands flat. | Hold lock-in for a deliberate beat of **at least 450 ms**, even when the server is faster. The button fills left-to-right (an ink progress bar inside it, 450 ms, ease-in-out), the other options dim to 40 %, then the reveal. Under reduced motion: no fill animation, but keep a 300 ms pause with "Checking…". This only waits on the submit response, so rule 1 is untouched. | S |
| P7 | **The timer runs during the shell animation and the reveal**, and has no stakes. | A ticking clock you can't act on adds stress without meaning. And it counts time the player was *made* to wait. | It's cosmetic by design (`round-timer.tsx`). Either start it when answers unlock, and pause it on reveal, or drop it from the round header. Giving it stakes (speed bonus, tie-break) changes scoring, which needs the owner's sign-off. | S |
| P8 | **The disabled "Lock in answer" is a heavy grey slab** (`opacity-60` of `btn`) that dominates the screen before any choice. | The strongest element on the page is one you can't use. | Disabled: outline style (`border-line`, `text-muted`). It becomes solid `btn` on selection with a 160 ms colour transition. | S |
| P9 | **Error and status text is 13 px muted, under the button.** Rate limited, offline and day closed all look like hint text (checked in code: `daily-round.tsx` MESSAGES). | A failed lock-in is the worst moment in the run. It needs to read as an error. | Put an inline alert card above the button, with an icon and text in `ink` (not colour alone). Offline: "You're offline. Your answer wasn't sent." with a Retry button. Day closed: a "Go to today's boss" button instead of "reload the page". Rate limited: show a short countdown ("Try again in 5 s") and disable lock-in until then. | S–M |
| P10 | **Loading states are empty dashed boxes** (`PlayLoading`, `HomeLoading`). Between rounds the old reveal just sits there until the new RSC payload arrives. | It reads as broken, not loading. | Use skeletons shaped like the real layout (eyebrow line, prompt lines, figure box, three option bars) with a gentle 1.5 s shimmer (static under reduced motion). On "Next round", put the button in a pending state right away ("Loading round 3…"). | S |

### 2.3 Round types

**Intuitive physics (gears)**

| # | Finding | Suggestion | Effort |
|---|---|---|---|
| R1 | On phone the diagram sits in a big card with a lot of empty space below the drawing (gear G/H cluster at the bottom, a blank lower half). The "bolted" label overlaps gear G and the neighbouring gear H. | Crop the generator's viewBox to the drawing's bounds plus a margin, and nudge the label below the gear outline. Generator change (`lib/puzzles/physics`). Players and models see the same picture, so re-check fairness after the change. | M |
| R2 | The rotation arrow is the only cue for "the direction given", and it's thin. | Thicken the arrow stroke a little. Fine as is. | S |

**Altered classic (text only)**

| # | Finding | Suggestion | Effort |
|---|---|---|---|
| R3 | Text-only rounds center a narrow column with a lot of empty page. It works, but it's the visually weakest round. | Put the changed rule in its own callout ("The twist: the room has a glass wall"), with a small "changed rule" tag. It's the point of the round, and it slows players down to read. The authoring format may need a `twist` field. | M |

**Shell game**

| # | Finding | Why | Suggestion | Effort |
|---|---|---|---|---|
| S1 | **Under reduced motion the shell game is unplayable.** `globals.css` sets `transition-duration: .01ms !important` for `*` inside `prefers-reduced-motion`. `!important` beats the component's `motion-reduce:duration-[1100ms]` utility, whatever the layer or specificity. So every swap is an instant jump. The three cups are identical, so a swap gives a frame **pixel-identical** to the one before, and the symmetric tray flip does too. The player sees the coin vanish, then a frozen picture for ~9.5 s (1600 + 400 + 6×1250 ms), then "Which cup hides the coin?". **Confirmed from the built CSS and the cascade, not by watching it**: the pane can't emulate reduced motion. | Rule 7 and DESIGN.md: "the shell game must offer a slower replay". Players who ask for less motion get a game they can't play. | Drive the cups with the Web Animations API or Motion's `animate()`: the CSS `transition-duration` reset doesn't touch those. Under reduced motion use a **slower, linear, smaller motion** (no arc, no rotation), not zero motion. Or offer a step mode: each swap shown as a highlighted pair of cups, "Swap 3 of 6: left ↔ right", with Next. Also scope the global reset so components can opt out (e.g. `:where(:not([data-motion-ok]))`). | M |
| S2 | **Cups swap on a single horizontal line**, so they slide *through* each other. A left↔right swap passes over the middle cup. | Real shell games arc one cup in front and one behind. Overlapping cups make "which one went where" ambiguous, so the puzzle tests guessing, not tracking. | Animate each swap along two arcs: one cup goes up and over (`y: -24px`), the other down and under (`y: +8px`, `scale 0.96`, lower z-index). 550 ms with `cubic-bezier(0.65, 0, 0.35, 1)` (ease-in-out), 150 ms rest between swaps. Players and models must see an equivalent sequence: the model sees numbered frames, so arcs only change the in-between frames. Check with the eval owner. | M |
| S3 | **The coin is shown for 1.6 s from page load**, while the player is still reading the prompt (on desktop the prompt is in the right column, the figure on the left). The coin sits *below* the cup, and the cups never lift or lower, so the coin just vanishes. | The most important frame of the round is easy to miss. "Vanishes" doesn't read as "goes under the cup". | Start with a **"Ready" button** in the figure ("Show me the coin", Enter or Space). On start: the cup lifts (`y: -28px`, 300 ms ease-out), the coin is visible under it for 1.2 s, the cup lowers (250 ms ease-in), then the swaps start. This also makes the timer fair (P7). | M |
| S4 | **No payoff at the reveal**: the cups stay down and nothing shows where the coin was. | It's the most satisfying payoff in the genre, and it's missing. | After the submit response (rule 1: only `correctAnswer` from the server), lift the cup at `correctAnswer` and show the coin. If you were wrong, lift your cup first (empty) for 250 ms, then the right one. Under reduced motion it's an instant swap to the lifted state. | S |
| S5 | **Fixed 288 px figure.** On desktop the cups are tiny inside a ~620 px card. | Bigger objects are easier to track, and desktop wastes the space. | Scale the stage to its container (`width: min(100%, 520px)`, SPACING as a percentage), with cups up to ~110 px wide. | S |
| S6 | **No replay.** DESIGN.md says the shell game "must offer a slower replay". The pilot decision says "shell games play once (slower under reduced motion)". | **Conflict for the owner to resolve.** A replay changes difficulty against the model, which sees all frames at once. | Recommendation: allow **one** slower replay (0.6× speed) for everyone, show "replayed" on the results row, and keep the bot comparison honest by noting it on Rules. Owner decision. | L (decision) |
| S7 | Known limit, not a rule 1 violation as written: the shell asset ships `start` and `swaps`, so the answer can be computed from the page JSON. | It's needed to animate client-side. | No action. Mention it on Rules if it ever comes up ("the animation is in your browser"). | — |

**Grid rule**

| # | Finding | Why | Suggestion | Effort |
|---|---|---|---|---|
| G1 | **Phone: the page is 1413 px tall in an 812 px viewport.** The first option starts at y = 857 (below the fold), and you can't compare the test grid with the options without scrolling back and forth. | The core of the round is visual comparison, and the layout fights it. | On phone: shrink the example cells (each example pair in one row at about 40 % width), and show the options as a **3-up row of grids** under the test grid, with the key badge on top. The test grid could stay sticky while options scroll. On desktop it's already better: two columns, though Lock in is just below the fold at about 750 px height. | M |
| G2 | **"Option A" text next to a "1" badge**, and the reveal and results say **"C · Option C"** / **"B · Option B"**. | Without the picture these labels mean nothing, and the reveal can't show what the right answer looked like. | Remove the "Option X" text, since the grid is the label (keep an `aria-label` "Option 1"). In the reveal and the results row, render the small option grid (the `GridImage` is already there) instead of the text. | S |
| G3 | **Grids use orange and blue on white**; the white card is fixed in dark mode (a recorded decision). | Fine: the decision ensures 3:1 against empty cells. | No change. Just keep the white card's 1.5 px `line` border in dark mode so it doesn't glare. | S |

### 2.4 Reveal (after each round)

| # | What's wrong or missing | Why it matters | Suggestion | Effort |
|---|---|---|---|---|
| V1 | **The options disappear** and are replaced by a definition list. You never see your choice marked against the right one. | Every great quiz reveal marks the answer *in place* (Duolingo, NYT). Text summaries make you re-read. | Keep the options and reveal on them, using only the submit response (rule 1). Right answer: accent border with a ✓ and "Correct". Your wrong pick: ink outline with a ✕ and "Your answer". Others dim to 50 %. Below them, a compact result card. | M |
| V2 | **A win and a loss look the same**: same card, same layout. The only difference is a filled vs outlined icon and the heading text. | A win should feel like a win. | **Win:** the heading in accent, the icon pops (scale 0.6 → 1.1 → 1, 320 ms, overshoot easing), "+1" (or "+2") floats up from the card into the progress segment. **Loss:** neutral ink, a calm 200 ms fade, no shake (shake reads as error and is bad for vestibular users). Reduced motion: no scale or float; the "+1" appears in place. No glows or confetti bursts: keep it NYT-calm (DESIGN.md "Look"). | S–M |
| V3 | **The boss's result is buried** as the fourth row of a table ("[FAKE LIGHTWEIGHT BOSS] Solved it in 0 of 3 runs"). On phone the long name squeezes the value column ("Solved it in / 0 of 3 runs" wraps). | The duel is the hook. "You ✓ vs Boss 0/3" should be the headline. | Head-to-head row: **You ✓** (or ✕) on the left, **[Boss mark] 0 of 3 runs** on the right, with a tiny 3-pip run strip (filled = solved, outlined = missed). Add one punchy line chosen from the response: "You beat it on this one", "It got this one too", "It fell for 'Counter-clockwise'". | M |
| V4 | **The answer key is a letter, the badge is a number**: the options show badges 1/2/3, but the reveal says "C · It can't turn". | Two labelling systems for the same thing. | Use the same badge everywhere: show "3 · It can't turn", or just the label. | S |
| V5 | **The reveal appears instantly**, with no transition. | No beat between the tension (P6) and the result. | The card fades and rises in (opacity 0→1, `y: 8px → 0`, 240 ms ease-out). Its rows stagger 40 ms apart: your result, then the boss row, then the button. Under reduced motion: an opacity-only fade over 120 ms. | S |
| V6 | **Focus goes to "Next round"** with `aria-describedby` on the heading and summary. That's good. Enter continues, which is good for speed. | — | Keep. Make sure the new reveal layout keeps the same description wiring. | — |

### 2.5 Results (`/results`)

| # | What's wrong or missing | Why it matters | Suggestion | Effort |
|---|---|---|---|---|
| E1 | **The end of the run isn't celebrated.** "4 – 3" and a 14 px "You beat today's boss". | It's the emotional peak of the day and the moment most likely to be shared. | Order: (1) the verdict as a headline ("You beat [Boss]" / "[Boss] wins today"), (2) the score counting up from 0 to its final value over 600 ms (ease-out), then the par appearing at 300 ms, (3) for a win, the accent underline sweeping under "You" (400 ms). Reduced motion: final numbers, no count. Announce the verdict once in the `h1`, not in a live region. | M |
| E2 | **Phone: the share squares are missing from results.** The rounds table carries the result, and you need another tap to `/share` to see your card. | The squares *are* the identity of a daily game. | Show the share card's squares under the score on phone too, and make "Share result" the primary full-width button. | S |
| E3 | **No native share.** Phone users must open `/share` and press "Copy text". | `navigator.share` with text and URL is one tap on iOS and Android, and share rate is a V1 success metric. | "Share" calls `navigator.share({ text, url })` when available, and falls back to copying with a toast. Keep "Copy text" as the secondary action. | S |
| E4 | **Desktop table columns**: the fixed 220 px "most common wrong answer" column crushes "Round", so "1 · Intuitive physics" wraps to three lines. | It looks broken at common laptop widths. | Use `minmax(160px, 1.2fr)` for Round and `minmax(0, 1fr)` for the wrong answer, with truncation and a full value in the expansion. Or drop the round-type text to a second, muted line. | S |
| E5 | **The table header is `aria-hidden`.** Each row button reads "1 · Intuitive physics Lost 0 / 3 Show the bot's answers". The "0 / 3" has no context. | Screen readers lose what the numbers mean. | Put the meaning into the visually hidden text of each cell ("bot solved 0 of 3 runs"), or use a real `<table>` with a disclosure button in the last cell. | S |
| E6 | **Expanded rows show runs but not the puzzle**: no prompt, no picture, no correct answer. | "Why did I lose round 1?" is the natural question, and the results page can't answer it. | In the expansion: the prompt (one line, truncated), the correct answer (or grid thumbnail), then the runs. This is after submission, so it's allowed. | M |
| E7 | **Raw run headers are long and muted** ("Run 1 of 3 · answered A (wrong) · FAKE development run, no model was called · 2026-12-07"). | Fine for credibility, heavy to scan. | Bold the outcome ("Run 1 · **A · wrong**"), and put source and date in a lighter second line. Keep the fake label prominent, as now. | S |
| E8 | **Naming drifts.** Home says "Humans vs AI", results says "Humanity / Silicon", the reveal and results say "Bot's par" and "Bot runs", the boss card says "boss". | Mixed metaphors make the duel fuzzy. | Pick two terms and use them everywhere: **Humans** vs **AI** for the global tally, **you** vs **the boss** (or its name) for the duel. Use "bot" only in Rules if at all. "Silicon" is fun but is a third name. | S |
| E9 | **The desktop aside has no link to the share page or the roster**, only "Copy text". "A new boss arrives at 00:00 UTC" is static. | Dead end and a missed return hook. | Add "Copy link" and "Boss roster" buttons. Replace the static note with the countdown (H6). | S |
| E10 | **Unfinished state**: "Finish today's rounds first · 0 of 5 rounds answered · Continue playing" shows even when nothing has been played. | "Continue" is wrong at 0. | At 0 answered: "You haven't played today · Play today's rounds". | S |

### 2.6 Share (`/share`), public share (`/s/<id>`), OG image

| # | What's wrong or missing | Why it matters | Suggestion | Effort |
|---|---|---|---|---|
| X1 | **The share card's legend shows only the accent square** as "solved", but the AI's solved squares are ink. | The legend contradicts half the card. | Legend: "filled = solved · outlined = missed", with one neutral filled sample. Or show both fills. | S |
| X2 | **The text version doesn't state the verdict, or that round 5 counts double.** | The shared text is the main artifact in group chats, and "Me 4 – AI 3" alone doesn't say who won. | Add a short verdict line ("Beat the boss" / "The boss won") and keep the squares. The verdict is not a spoiler. | S |
| X3 | **The `ShareCard` url slot is always `""`**, which renders an empty line. | Wasted space and an unfinished look. | Remove the slot, or show the domain once it's chosen. | S |
| X4 | **`/share` has no site header**, and its empty state is a lone card at the top of a blank page. | You can't get out except with the back arrow. | Use the standard `SiteHeader`. | S |
| X5 | **`/s/<id>` is a weak landing page for a newcomer.** It doesn't say what Turing Trap is, who today's boss is, or "Can you beat a 4?". The status line becomes "Humanity is winning on 2026-12-07 · 100%" (ISO date, tiny n). | This is the viral entry point, and conversion depends on a two-second pitch. | When the shared day is today (checked on the server), add a headline "Can you beat 4 against [Boss]?". For older shares, use "Today's boss is [Boss]. Can you beat it?". Then add one line of explanation ("5 puzzles · 2 minutes · a real AI model, run ahead of time"), today's boss card, then the CTA. Use a friendly date and hide the percentage under the threshold (H1). | M |
| X6 | **OG image**: default sans (not Space Grotesk), a lot of empty right half, small meta text, no verdict, no brand call. | The OG image *is* the ad in every chat preview. | Load Space Grotesk in `next/og`. Put the score left, the squares right, the verdict ribbon ("Beat the boss"), and "WitCheck · Can you outwit today's AI?" at the bottom (no domain until one is chosen). Check legibility at 300 px wide (an iMessage preview). | M |
| X7 | **Bad share ID → Next's unbranded default 404** (light, centered, no header). Its "Skip to content" link has no `#main` target. | Off-system and a dead end, and old links will hit it. | Add `app/not-found.tsx`: site header, "This result link doesn't exist (or it expired)", and a "Take on today's boss" button. | S |
| X8 | **Page title duplicates the brand**: "WitCheck #340 · Me 4 – AI 3 · WitCheck". | Looks sloppy in tabs and bookmarks. | Use `title: { absolute: … }` for this page. | S |

### 2.7 Boss roster (`/roster`)

| # | What's wrong or missing | Why it matters | Suggestion | Effort |
|---|---|---|---|---|
| B1 | **It doesn't feel collectible.** Only bosses you've met appear, as text rows. | PRODUCT.md calls it a "collectible roster". Collection pull needs visible empty slots. | Show the ladder as a grid of boss cards: met bosses with mark and record, unmet ones as outlined silhouettes labelled with tier and "Meets you on a weekend". A beaten boss gets a stamp-like "Slain" badge (outline plus text, not colour alone). | M–L |
| B2 | **The "My records" tab wraps to two lines on phone** (three `flex-1` tabs at 13 px). | Uneven tab heights look broken. | Shorten the label to "Mine", or use `text-[12px]` with `whitespace-nowrap`, or a segmented control with an underline indicator that slides 200 ms between tabs. | S |
| B3 | **All-time shows "100 % humanity won · 1 game".** | Small-count rule (H1). | Under the threshold: "Too few games yet". | S |
| B4 | **Slayers**: "1 boss slain / Not enough players this week yet for a ranking" is clear and honest. | — | Add a weekly 7-day dot strip (Mon–Sun, filled = slain) for a sense of progress. | S |
| B5 | **The stat tiles at the top** (1–0, 1, 1) duplicate home. | Fine. | Keep, but match home's labels ("streak" vs "day streak"). | S |

### 2.8 Rules (`/rules`)

| # | Finding | Suggestion | Effort |
|---|---|---|---|
| U1 | "You see the boss's raw, unedited answers **after you play each round**": the reveal shows only the pass rate. The raw answers are on results. | "…on your results, after you finish." (copy fix) | S |
| U2 | "rounded down at a half" is hard to parse. | "…its expected score from its pass rates (2.5 rounds down to 2)." | S |
| U3 | Long and text-dense, but appropriately so for a credibility page. The "Bosses so far" table works on phone. | Add an in-page index for How it works, Today's boss, Bosses so far and Grading. Keep the anchor IDs. | S |

### 2.9 Site chrome and global

| # | Finding | Suggestion | Effort |
|---|---|---|---|
| C1 | **No page transitions.** Route changes cut hard, including Home → Play, the most important one. | Use React's `<ViewTransition>`, which the installed docs cover in `node_modules/next/dist/docs/app/guides/view-transitions.md` (read it, and the version-16 upgrade note, for the flag it needs). Cross-fade over 200 ms, and morph the Play button into the round header. It degrades to an instant cut and must be skipped under reduced motion. Low priority after the items above. | M |
| C2 | **The desktop header's `subtitle` ("Today's results") sits in the nav row** like a fourth link. | Muted, smaller, with a separator ("WitCheck / Today's results"), or drop it since nav already marks the current page. | S |
| C3 | **Button styles are split**: the shadcn `Button` (h-52/56) vs hand-rolled `bg-btn` buttons in `choice-form`, `round-reveal`, `error.tsx` and home's Play link (h-14, h-16, h-11). | Route every action through `Button` (add an `xl` size for Play and Lock in). One place for press states (P5) and focus. | S–M |
| C4 | **Radii drift**: 10, 12, 14, 16, 20 px and `rounded-md` all appear. DESIGN.md says "10–20 px". | Define `--radius-sm 10`, `--radius-md 14` and `--radius-lg 20` in `@theme` and use only those. | S |
| C5 | **Type scale is ad hoc**: 11, 12, 13, 15, 17, 22, 26, 36, 40, 44, 56 and 64 px all appear. | Define a 6-step scale in `@theme` (`--text-eyebrow 12`, `--text-body 15`, `--text-lead 18`, `--text-h2 24`, `--text-h1 32`, `--text-score 56`) and map the components onto it. | M |

---

## 3. Motion system proposal

### 3.1 Principles

1. **Motion explains state; it doesn't decorate.** Every animation answers "what changed?" (selected, checking, right/wrong, score moved).
2. **One beat of suspense, then the payoff.** Use an anticipation step only at lock-in, the shell start and the results score.
3. **Calm, NYT-style.** No glows, gradients, confetti storms or robot imagery (DESIGN.md "Look"). Celebrate with scale, an accent sweep and numbers.
4. **Reduced motion means less motion, not broken motion.** Keep state changes as opacity or instant changes. For the shell game, which *is* motion, use slower, simpler movement or a step mode.
5. **Only the submit response drives reveal visuals.** Every post-reveal animation (marking options, lifting the cup, +points) reads only `SubmitResponse`. Nothing is precomputed from the page payload (rule 1).

### 3.2 Tokens (add to `app/globals.css` `@theme` and `lib/design/tokens.ts`)

| Token | Value | Use |
|---|---|---|
| `--dur-instant` | 80 ms | press scale, key badge |
| `--dur-fast` | 120 ms | option selection colours, hover |
| `--dur-base` | 240 ms | reveal card in, tab indicator, toasts |
| `--dur-slow` | 400 ms | accent sweep, interstitials |
| `--dur-beat` | 450 ms | minimum lock-in anticipation |
| `--dur-count` | 600 ms | score count-up |
| `--ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | things entering |
| `--ease-in-out` | `cubic-bezier(0.65, 0, 0.35, 1)` | shell swaps, the lock-in fill |
| `--ease-pop` | `cubic-bezier(0.34, 1.56, 0.64, 1)` | win icon, streak pulse (small overshoot) |
| `--stagger` | 40 ms | list and row reveals |

### 3.3 Reusable patterns

| Pattern | Spec | Reduced motion |
|---|---|---|
| **Press** | `scale(0.98)` at `--dur-instant` on `:active` | none |
| **Select** | border and background colour plus an inset 1 px accent `box-shadow` (no layout shift), at `--dur-fast` `--ease-out`; the key badge turns filled with a ✓ (not colour alone) | same state change, no tween |
| **Enter** | opacity 0→1, `translateY(8px)→0`, `--dur-base` `--ease-out`, children staggered | opacity only, 120 ms |
| **Beat** | a hold of ≥ `--dur-beat` with the button-fill progress | 300 ms hold, no fill motion |
| **Pop** (win) | scale 0.6→1, `--ease-pop`, 320 ms | appears instantly |
| **Count** | number tween 0→value over `--dur-count` `--ease-out`, `tabular-nums` | final value |
| **Bar** | `width` (or `scaleX`) transition 600 ms `--ease-out` on tug-of-war updates; no live region (DECISIONS) | instant |
| **Arc swap** (shell) | two cups on opposite arcs, 550 ms `--ease-in-out`, 150 ms rest | linear slide at 1100 ms with the cups kept apart vertically, or step mode |

### 3.4 Library: CSS first, Motion where it earns its place

**CSS and Tailwind alone cover:** press and select states, the enter fade and rise (`@starting-style` or `tw-animate-css`, already imported), the tug-of-war width transition, progress-segment fills, the streak pulse, skeleton shimmer and tab indicators.

**Use Motion (`motion` package, `motion/react`) for:**
1. **The shell game.** Motion's `animate()` runs on the Web Animations API, so the global CSS `transition-duration` reset doesn't affect it. This fixes S1 without a global opt-out. It also gives sequencing (`await animate(...)`), arcs via keyframes, and a clean way to slow everything for reduced motion (`useReducedMotion()`).
2. **The reveal.** `AnimatePresence` and `layout` animations for options turning into a marked state, and the "+1" flying into the progress segment (`layoutId`).
3. **The score count-up.** `animate(0, value, { onUpdate })` with `useReducedMotion()`.

Check before adding it: Motion is listed in the stack (CLAUDE.md, DESIGN.md) but not installed. Pin an exact version and lazy-load it on `/play` and `/results` only, so home stays light. It touches nothing on the "ask first" list (auth, payments, analytics).

**Global reduced-motion reset:** keep it, but scope it so a component can opt in to its own reduced-motion behaviour, e.g. `*:where(:not([data-motion="managed"]))`. Then add a test that the shell game advances under `prefers-reduced-motion: reduce`.

---

## 4. Quick wins vs bigger bets

### Quick wins (under an hour each)

1. Reset scroll and focus the round heading after each round (P1).
2. No accent fill on the empty tug-of-war bar (H2).
3. Threshold every public count, including "players today" (H1, B3, X5 status).
4. Hide the `[DAILY QUOTE]` block until a real quote exists (H8).
5. Use the same option label in reveal and options: badge number, not a letter (V4).
6. Grid options: drop the "Option A" text, and show the grid thumbnail in the reveal and results (G2).
7. Lift the correct shell cup on reveal (S4); it's server-response-driven.
8. Results desktop column widths (E4); real context for the results row's screen-reader text (E5).
9. Share legend fix (X1), verdict line in the share text (X2), remove the empty url slot (X3).
10. `app/not-found.tsx` (X7) and `/share` with the site header (X4).
11. Fix the Rules copy (U1, U2), the "Continue playing" text at 0 answered (E10), and pick one naming scheme (E8).
12. Selection transition, press scale, constant border width (P5); outlined disabled Lock in (P8).
13. Native share button with a copy fallback (E3).
14. Footer links at 44 px (H9); roster tab label (B2).

### Bigger bets (half a day or more)

1. **Shell game rebuild** (S1, S2, S3, S5) with Motion: a Ready start, the cup lift, arc swaps, responsive size, and a working reduced-motion path. Needs the S6 replay decision.
2. **Reveal redesign** (V1, V2, V3, V5, P6): marking options in place, the lock-in beat, the win/loss difference, and the head-to-head boss row.
3. **End-of-run moment** (E1, E2, E9, H5, H6): the verdict headline, the count-up, squares on phone, the countdown on results and home.
4. **Progress bar as a running scorecard** (P3, P4), with a round 5 "final round" beat.
5. **Viral landing** (X5, X6): the `/s/<id>` pitch and the OG image redesign.
6. **Collectible roster** (B1) and a boss mark system (H4).
7. **Design-system pass** (C3, C4, C5): one Button, radius and type tokens, motion tokens (section 3.2).
8. **Phone grid layout** (G1).

---

## 5. Accessibility and rule risks found

| Risk | Severity | Where | Note |
|---|---|---|---|
| **Shell game unplayable under reduced motion**: the global `!important` reset makes swaps instant, and the identical cups make them invisible. | **High** | `app/globals.css` reduced-motion block × `components/game/shell-game.tsx` | Confirmed from the built CSS (`.next/static/chunks/*.css`) and the CSS cascade, not watched: the pane can't emulate reduced motion. Breaks rule 7 and DESIGN.md's reduced-motion line. |
| **The DESIGN.md "slower replay" requirement isn't met**, and the pilot decision says "plays once". | Medium | `docs/DESIGN.md` vs `docs/DECISIONS.md` (playtest entry) | Conflict for the owner (S6). |
| **Focus lost to `<body>` and scroll kept between rounds**; the "Double points" cue was hidden. | Medium | `daily-round.tsx` (`router.refresh()`) | Measured: `scrollY ≈ 85`, `activeElement = BODY`. |
| **Small or zero counts shown publicly**: "players today" has no threshold; 100 % from n=1 in the tug-of-war, share status and roster all-time. | Medium (content rule) | `app/page.tsx:151`, `live-tug-of-war.tsx`, `lib/share` `humanityStatus`, roster all-time | DESIGN.md content rules; no invented numbers, but misleading. |
| **Results rows lack column context for screen readers** (header `aria-hidden`). | Medium | `app/results/page.tsx` header, `results-row.tsx` | — |
| **Garbled tug-of-war `aria-label`** with no results: "Today vs X: no results yet humans, – AI". | Low | `tug-of-war-bar.tsx` | Build the label from parts, e.g. "No results yet today". |
| **Inline footer links under 44 px.** | Low | `app/page.tsx` "More" nav; inline text links elsewhere | Rule 7 asks for 44 px. WCAG 2.2's 24 px minimum exempts inline links, but the project rule is stricter. |
| **Default 404's skip link points at a missing `#main`.** | Low | no `app/not-found.tsx` | Fixed by X7. |
| **Errors styled as muted hints** (rate limited, offline, day closed). | Low | `choice-form.tsx` status line | `role="status"` is right; the visual weight is wrong (P9). |
| **Shell game has no non-visual equivalent.** | Accepted limit | — | It's inherently visual. Consider a line on Rules stating it. The step mode (S1) helps low-vision users. |
| **Shell asset contains `start` and `swaps`**, so the answer is computable from the page. | Known limit, not a violation as written | `lib/puzzles/assets`, `/play` payload | Needed for client animation (S7). |

**Checked and passing:**
- **Contrast in both themes.** `lib/design/tokens.test.ts` passes (31 tests, run 2026-12-07). In screenshots, text and borders read well in light and dark. The one weak spot is the selected option's accentSoft fill, about 1.2:1 against white; it's fine today because the thicker border carries the state (see P5 before changing it).
- **Keyboard play works as specified.** 1–3 selects, Enter locks in, focus lands on Next round, and Enter continues. I played two full runs keyboard-only.

**Guardrails for every suggestion above:**
- **Rule 1:** reveal visuals (marking options, lifting the cup, +points, boss row) use only the `/api/submit` response.
- **Par stays hidden** until the run ends: no running boss total (P2).
- **No live regions** on polled stats or count-ups (DECISIONS: `/api/stats` polling).
- **Owner sign-off needed** for anything that gives the timer stakes, changes scoring, or adds a replay (P7, S6).
- **No analytics or tracking** is introduced by any item here.
- **Brand:** "WitCheck" and "Turing Trap" are spelled correctly everywhere I looked. The share card's "WitCheck #340 · Turing Trap" is consistent with PRODUCT.md.
