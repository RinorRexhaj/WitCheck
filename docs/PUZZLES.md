# PUZZLES.md — round types and authoring rules

## Rules for every puzzle

1. **One unambiguous answer**, checkable by code or by a written rule. If two reasonable people could argue, it does not ship.
2. **Fresh surface.** Public puzzles are in training data. Use known puzzles only as templates: change a constraint, regenerate the layout, or generate from code with a new seed. A puzzle is spent once someone answers any round of its day: the day is then shown in full on the archive (`/days`), and the scheduler never picks its puzzles again. If nobody played the day, it stays out of the archive and its puzzles can return at least 14 days later, after all unused ones (DECISIONS.md, 2026-12-15). Mark your own browser with `pnpm testers` so checking the site doesn't spend a day. Puzzles shown in the pilot are spent too: the scheduler skips them (excluded test sessions don't count).
3. **Humans must be able to do it in ~20–30 seconds.** Human-test before shipping (20–30 playtesters in the pilot; ongoing spot checks).
4. **Multiple choice (3 options) by default.** Free-text answers are hard to grade fairly for both humans and models.
5. **Record provenance:** generator + seed, or the source that inspired it and its license.

## Round types

### 1. Intuitive physics (strongest round)
Generated diagrams with code-checked answers.
- Gear trains: in a row of N meshed gears, odd N turns the same way as the first; an odd closed loop locks; a jammed gear locks everything meshed to it.
- Levers/seesaws: compare weight × distance.
- Pulleys: fixed vs movable (movable ≈ half the force).
- Stability: offset block stacks topple when the centre of mass leaves the base.
- Liquids: connected vessels settle at equal height; tanks with valves (avoid viral "which glass fills first" layouts).

### 2. Altered classics
Famous puzzle, one rule changed so the memorized answer is wrong. Examples: river crossing where the boat fits everyone; Monty Hall with two cars and one donkey (stay wins 2/3); jug puzzles that are impossible (6 L and 12 L jugs cannot measure 4 L).
Humans also fall for pattern override sometimes — that is fine; it keeps the par honest.

### 3. Shell game (animated state tracking)
Cups or cards swapped 6–10 times, optionally followed by a global transform (rotate the tray). The browser plays an animation; the model receives the same sequence as numbered frames. Text-only swap puzzles are only for lightweight-model days.

### 4. Grid rule (rule induction)
2–3 small input→output grid pairs, apply the rule to a test grid. Templates: gravity, recolor the largest object, mirror completion, fill enclosed regions, connect same-colored dots. Frontier models solve many of these — use mainly on lightweight-model days. Decide and log whether the model sees images or text arrays.

### 5. Predict the bot
Show a puzzle the boss failed; the player picks the boss's most common wrong answer from 3 options. Uses the pipeline's modal wrong answer. Use only puzzles that never appeared on a day someone played: the archive (`/days`) shows every played puzzle's most common wrong answer once its day is over, so a past daily puzzle's answer here would already be public (rule 1).

### 6. Visual puzzle
107 different types, most of them based on ideas from the research banks, each with its own seeded generator in `lib/puzzles/visual`: following strings and tracks, inside and outside, what lies on top, mirrors, folding, balance, light, illusions, symmetry, counting and fitting. One puzzle of each, and more of the types Haiku 5.5 finds hard (`apple`, `vines`, `way-back`, `biscuits`). What those have in common is two changes at once, or a left and right that turn with you; the seven types in `visual/twists.ts` are built the same way. More seeds give more versions. Original black, grey and white drawings on a paper card, so nothing depends on colour. Picture options are "The left one", "The middle one" and "The right one".

Rounds 4 and 5 of every day, two different kinds (DECISIONS.md, 2026-12-17). `daily:schedule` only takes approved ones with at least 3 graded boss runs, right in at most half. The 60 in the first 30-day plan are approved (owner, 2026-12-17); the rest are pending. For those, first see which ones Haiku misses (`pnpm eval:plan --type visual --pending`), then test those on people. Check by hand every one Haiku misses: a wrong answer key looks just like a miss.

`pnpm daily:rotation` plans 30 days from the boss's results into `puzzles/rotation.json`: round 5 is always hard, round 4 may be any tested visual puzzle. Try the plan at `/dev/rotation` with `pnpm dev` (it needs `pnpm puzzles:import --approve-all` and `pnpm eval:import` on the dev database), and schedule a planned day with `pnpm daily:schedule --date YYYY-MM-DD --rotation-day N`. The plan in the repository has 27 days: ten puzzles whose answers were public are retired in production, so the eight days that used them were rebuilt or dropped (2026-12-17). Days 1–3 are already published from it. Keep this plan until every day in it is published: running `pnpm daily:rotation` again overwrites it and starts from day 1. Make the next plan from production's results, since other databases don't know which puzzles are retired or used there.

Candidate files hold the drawing; `pnpm puzzles:import` turns it into a finished PNG, and the site refuses a drawing for this round type. As SVG, a script could read many answers from the markup: `hatched` turns exactly one line, `weave` is drawn in order, counts are numbers of elements. The pictures have to be seen: their descriptions never help to solve them, and the home and rules pages say so.

## Player suggestions

Players send ideas from `/suggest` (DECISIONS.md, 2026-12-10). They hold answers and are read only offline, as the owner:

```bash
pnpm submissions list --status new            # read new suggestions (answers included: keep private)
pnpm submissions set <id> rejected --note "…"   # or accepted
pnpm submissions to-candidate <id> --id altered-classic-community-0001
```

`to-candidate` drafts a pending altered-classic candidate with `credit` and `submissionId`. Every player sees the credit name: check it isn't offensive and doesn't impersonate anyone, and change it to "a player" if in doubt. Rewrite it for a fresh surface (rule 2) before approving it; never ship a suggestion as sent. For ideas that need a picture, build the candidate with a generator and add `credit` and `submissionId` by hand. From there it is reviewed, playtested and run against the models like any other candidate. On the day it runs, its author's own game doesn't count publicly. A committed candidate carries a production suggestion ID: dev and CI databases import it with the credit but no author link (with a warning); a production import refuses an ID it can't find.

## Player reports

Before scheduling a puzzle again, and after each day, check `pnpm feedback list --kind puzzle`: reports are grouped by puzzle, most-reported first. A puzzle with a credible "the answer is wrong" or "two answers work" report is rejected or retired (rule 8, rule 1 above).

## Cut or demoted

- Abductive "most plausible explanation" — models are good at it and answers are arguable.
- Self-referential logic — reasoning models solve by case analysis; slow and intimidating for casual players.
- Text-only state tracking vs reasoning models.
- Social subtext / sarcasm, hallucination detector — ambiguous or knowledge-based, not intuition-based.

## Interactive round (V2 candidate)
A 30-second mini-environment with unexplained controls (ARC-AGI-3 style). The model is run through it offline; players watch a replay of the bot's moves after their own attempt. Most expensive to build; strongest human edge.

## Sources for inspiration (verify licenses before reusing items)

- Misguided Attention — altered classics (CC0): https://github.com/cpldcpu/MisguidedAttention
- DeepMind unpuzzles & simple reasoning (Apache 2.0 code, CC-BY 4.0 data): https://github.com/google-deepmind/unpuzzles_and_simple_reasoning
- BlindTest, "VLMs are blind" — visual perception tasks: https://vlmsareblind.github.io/
- MechBench — gears, pulleys, levers, liquids: https://arxiv.org/abs/2410.00318
- BIG-bench — tracking shuffled objects, logical deduction (Apache 2.0): https://github.com/google/BIG-bench
- Bongard-LOGO — visual concept generator: https://github.com/NVlabs/Bongard-LOGO
- ARC Prize (ARC-AGI 1–3): https://arcprize.org
- Simon Tatham's Puzzle Collection — generators (MIT): https://www.chiark.greenend.org.uk/~sgtatham/puzzles/
- SimpleBench public set (MIT): https://github.com/simple-bench/SimpleBench

A fuller problem bank (80 items) exists in the "Puzzle Sources & Problem Bank" doc.
