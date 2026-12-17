# PRODUCT.md — WitCheck / Turing Trap

## One line

A 2-minute daily browser game where you try to beat a real AI model on 5 puzzles built around things humans still do better: seeing, intuitive physics, and spotting a changed rule.

## Names

- **WitCheck** — the platform and brand. Tagline (desktop home): *Can you outwit today's AI?*
- **Turing Trap** — the first daily game on WitCheck. Other games may live under WitCheck later.
- Domain: not yet registered (`[WitCheck URL]` placeholder in UI).

## Who it is for

- Primary: curious mainstream players who like daily puzzles (Wordle/Connections habit) and have opinions about AI.
- Secondary: the AI/tech community, who share results when a flagship model loses.

The framing for mainstream players is "humans vs AI". Model names are never required to understand the game: while one model is the boss every day, the main screens say "the AI boss" and its name is one tap away ("Which AI is it?").

## Core loop (one day)

1. Open the home screen: today's boss, the all-time Humans vs AI score, a big Play button.
2. Play 5 rounds (~2 minutes total).
3. Results: your score vs the boss's par, per-round outcome, the bot's pass rate and its most common wrong answer, and the bot's raw, unedited response on demand.
4. Share a spoiler-free card. Come back tomorrow.

## Rounds

**For now (2026-12-17):** rounds 1–3 are three of intuitive physics, altered classic, shell game and grid rule, taking turns. Rounds 4 and 5 are visual puzzles the boss finds hard; round 5 counts double. Predict the bot comes later.

| # | Round | What the player does | Why humans have an edge |
|---|-------|----------------------|-------------------------|
| 1 | Intuitive physics | Read a generated diagram (gears, levers, pulleys, liquids) and pick the outcome | Models still misread diagrams; answers are code-checkable |
| 2 | Altered classic | Solve a famous puzzle with one rule changed | Models recall the textbook answer |
| 3 | Shell game | Watch an animation of cups/cards being swapped, pick the final position | Visual tracking over time |
| 4 | Grid rule | Infer a rule from 2–3 small grid examples, apply it | Fine on lightweight-model days; frontier models are strong here |
| 5 | Predict the bot | Pick the wrong answer the bot gave most often on a puzzle (multiple choice) | Theory of mind about the machine; double stakes |

Cut or demoted (see `DECISIONS.md`): abductive "most plausible explanation", self-referential logic, text-only state tracking against reasoning models, social subtext/sarcasm, hallucination detector.

## The daily boss

- One model per day. **For now it is Haiku 5.5 every day** (`DECISIONS.md`, 2026-12-16). Later, a weekly ladder: lightweight models Mon–Tue, balanced Wed–Fri, flagships Sat–Sun.
- Flagships are evaluated at their **default reasoning setting**, not nerfed. They are allowed to win sometimes.
- The boss's score is a **par**: fixed per day, hidden until the player finishes.
- Each puzzle is run 3–10 times per model (adaptive sampling). The bot's result per round is shown as a pass rate ("solved 3/10"), not a single sample.

## Scoring and stakes

- Player gets 1 point per round won in rounds 1–4 and 2 points for round 5 (max 6).
- The boss's par is its expected score: the sum of its pass rate × round points, rounded half-down (pass rate over graded runs; unparseable replies and refusals are not graded).
- Player "beats the boss" if their score > the boss's par for the day; a tie goes to the boss.
- Until predict-the-bot puzzles exist, round 5 is a visual puzzle (`DECISIONS.md`).
- Target balance: humans beat the daily boss on roughly 65–75% of days. Losing to a chatbot too often feels bad.

## Screens (see lo-fi wireframes and `DESIGN.md`)

1. **Home** — above the fold on phone: today's boss card (with "Turing Trap #N"), Humans vs AI all-time games won (finished days beaten vs lost; headline number), today's tug-of-war bar, Play button. Below: a daily quote with a verified source, Your stats, The game so far.
   - **New-player state:** no streak badge, button reads "Take on your first boss", stats replaced by "No record yet".
2. **Round** — scorecard (5 segments), "you vs the boss" strip with your points so far, prompt, puzzle area, 3 answer options, Lock in. No timer.
3. **Results & reveal** — score vs par, per-round table (you / bot pass rate / most common wrong answer), expandable raw model response, link to all runs, tug-of-war, link to Rules of Engagement.
4. **Share** — image card + text version: `WitCheck #N · vs the AI boss (<strength>)` (the model's name when models take turns), `Me 4 – AI 2`, two rows of filled/outlined squares, URL. No spoilers.
5. **Boss roster** — your record per model, humanity's win rate per model, your weekly rank (bosses slain this week; a named slayer leaderboard waits for optional sign-in).
6. **Rules of Engagement** — exact model IDs, settings, dates, sampling method. Public credibility page.

Desktop uses the same screens in a two-column layout; results and share are merged. Light and dark mode.

## Credibility principles

- Show the bot's raw output unedited.
- Publish exactly how each model was run.
- Report pass rates over multiple runs; never a cherry-picked single sample.
- Answers are verifiable by code or by unambiguous rules.

## Retention hooks

- Streak, record vs each boss (collectible roster), bosses slain.
- Year-long story: humanity's win rate vs flagships over time.
- "Yesterday's best AI fail" content after the daily reset.

## Non-goals for V1

- Native mobile apps (web first; store names later would need a suffix like "WitCheck: Beat the AI").
- Accounts/sign-in (anonymous player ID cookie first; sign-in later attaches history).
- Real-time multiplayer, user-generated puzzles, monetization.

## Success metrics (V1)

- D1 / D7 / D30 retention of players who finish day 1.
- Share rate per completed game.
- Share of days where humans beat the boss (target band 65–75%).
- Puzzle dispute rate (reports of wrong/ambiguous answers) — target near zero.
