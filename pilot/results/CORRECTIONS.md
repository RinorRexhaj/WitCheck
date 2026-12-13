# Corrections to imported results

Imported runs are immutable (CLAUDE.md rule 3; `model_runs` rejects updates
and deletes), so a mistake found after import is corrected in the result
file and recorded here. The stored run keeps its original value.

## 2026-12-13: thinking setting of the first 18 runs

Files: `altered-classic-bat-and-ball-plain` and `grid-rule-connect-0001`,
chats 1–3, for `opus-5.5`, `sonnet-5.5` and `haiku-5.5`.

- **Imported as:** `settings_shown: extended thinking off`, stored as
  `settings.reasoning = "extended thinking off"` (dev database, imported
  2026-12-12).
- **Actually:** incognito claude.ai chats at the app's default setting. The
  app showed thinking before each reply. The result files now say
  `app default (thinking shown)`.
- **Effect:** only the stored label is wrong. The replies, grades and pass
  rates are unchanged. The runs are in the dev database only; no day uses them.
- **Later runs** use the app default and are labelled
  `app default (thinking shown)`, per DECISIONS 2026-12-06 (run models at
  their default reasoning setting).
