# M1 pilot: manual model testing

For now, bot results come from testing models by hand in regular chat apps
(DECISIONS.md, 2026-12-07). This folder holds the test pack and your results.

## 1. Review the puzzles

```bash
pnpm puzzles:review                                  # writes puzzles/REVIEW.md (with answers)
pnpm puzzles:set-review approved <id> <id> …         # or: rejected
pnpm puzzles:set-review approved --round-type physics   # a whole round type at once
pnpm puzzles:import                                  # load reviewed puzzles into the dev database
```

REVIEW.md is text only. To see the diagrams, shell-game frames and grids you
are approving, build a preview pack: `pnpm pilot:pack --models preview:flagship
--include-pending`, then open the `image.png` files in `pilot/pack/`. (Delete
the empty `pilot/results/preview/` folder afterwards.)

## 2. Build the pack

```bash
pnpm pilot:pack --models opus-5.5:flagship,sonnet-5.5:balanced,haiku-5.5:lightweight --per-category 12
```

- `--models` lists a short label and tier for each model you will test.
  Labels use lowercase letters, digits, `.` and `-`.
- `--per-category` limits how many puzzles of each round type are included;
  leave it out to include every approved puzzle.
- This writes `pilot/pack/<puzzle>/prompt.txt` (and `image.png` for visual
  rounds) and an empty result file per model and chat in `pilot/results/`.
  Re-running never overwrites a result file.

## 3. Run each chat

For every result file `pilot/results/<model>/<puzzle>__chat<N>.md`:

1. Open a **new chat** in the app, with **memory off** and the model selected.
2. Attach `image.png` (if the puzzle has one) and paste `prompt.txt` exactly.
3. Fill in the front matter: `app`, `model_shown` (as the app shows it),
   `model_id` if the app shows an exact ID, `settings_shown` (e.g. extended
   thinking on), `date`, and `refused: yes` if the model declined.
4. Paste the model's **whole reply, unedited**, below the closing `---`.

Each puzzle needs 3 separate chats per model (`chat1`–`chat3`).

## 4. Import

```bash
pnpm pilot:import -- --dry-run   # check the files and how each reply was graded
pnpm pilot:import                # store the runs in the dev database
```

Imported runs are immutable: editing a result file afterwards is reported and
not applied. Commit the filled-in result files; they are the record of how
each result was obtained.

Runs for a model that is already the boss of a day with those puzzles, once
that day's par is set, are skipped with a warning: the par is frozen, and new
runs would change the pass rates shown against it (DECISIONS.md). Runs for
other models, such as the `manual:` testers against the fake dev bosses, are
unaffected.

## 5. Human playtests (`/pilot`)

**The pilot spends the puzzles it shows.** `pnpm daily:schedule` never picks a puzzle a tester has seen (DECISIONS.md, 2026-12-12; sessions you mark with `pnpm pilot:exclude` don't count). With 20–30 testers almost every approved puzzle gets seen, so before launch generate new ones (more seeds in `GENERATION_PLAN`, `pnpm puzzles:generate`) and write new altered classics, then review and import them.

The playtest is invite-only: testers open `/pilot?t=<PILOT_TOKEN>`, which
remembers them in a cookie and drops the token from the address bar. Without
the link, `/pilot` is a 404 (in local development with no token set, it's
open). A session has up to 20 approved puzzles (5 per round type). Testers
never see whether an answer was right, only their total at the end.

To share it with testers, deploy a Vercel preview:

1. Import the GitHub repository in Vercel (vercel.com → Add New → Project).
2. Add environment variables for **Preview**: `DATABASE_URL` (Supabase dev
   transaction pooler, as `witcheck_app`), `TRUSTED_PROXY=vercel`,
   `PLAYER_COOKIE_SECRET` and `PILOT_TOKEN` (a random string you make up;
   anyone with it can play). Never the production database.
3. Push or redeploy, then send testers `<preview-url>/pilot?t=<PILOT_TOKEN>`.
   To shut testers out, change the token.
4. Approve and import puzzles first (`pnpm puzzles:import`); the playtest only
   uses approved ones.

To try the playtest before reviewing, `pnpm puzzles:import -- --approve-all`
loads every pending puzzle into the dev database as approved (candidate files
are unchanged). Run `pnpm puzzles:import` afterwards to restore the real
review status. Playtests you try are stored and count in the report.

## 6. Report

```bash
pnpm pilot:report   # writes docs/pilot/REPORT.md
```

Per round type: human pass rate (with a 95% interval and median time), each
model's pass rate, the gap to the flagship models, and a keep / borderline /
drop recommendation (keep at 20 points or more). It also lists puzzles the
flagships mostly got wrong, as starting points for predict-the-bot rounds.
The lineup decision is yours; record it in `docs/DECISIONS.md`.
