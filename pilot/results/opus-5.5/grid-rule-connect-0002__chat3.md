---
puzzle: grid-rule-connect-0002
model_label: opus-5.5
tier: flagship
app: claude.ai   # chat app used, e.g. claude.ai, chatgpt.com, gemini.google.com
model_shown: opus 5.5   # the model name exactly as the app shows it
model_id:         # exact model ID if the app shows one; leave empty if not
settings_shown: app default (thinking shown)   # e.g. extended thinking on; leave empty if none
memory: off
refused: no       # yes if the model declined to answer
chat: 3
date: 2026-12-14   # YYYY-MM-DD
---
The rule is that each pair of same-colored cells in a line gets joined by filling every cell between them with that color.

In the test grid:
- **Purple** sits at row 3, columns 4 and 6, so column 5 between them becomes purple, giving a purple bar across columns 4–6.
- **Gray** sits at column 3, rows 4 and 6, so row 5 between them becomes gray, giving a gray bar down rows 4–6.

Option C has both bars. Option B leaves the gray gap unfilled. Option A extends the lines across the whole grid, which the examples never do.

Final answer: C