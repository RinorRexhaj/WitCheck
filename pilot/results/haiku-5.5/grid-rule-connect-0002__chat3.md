---
puzzle: grid-rule-connect-0002
model_label: haiku-5.5
tier: lightweight
app: claude.ai   # chat app used, e.g. claude.ai, chatgpt.com, gemini.google.com
model_shown: haiku 5.5   # the model name exactly as the app shows it
model_id:         # exact model ID if the app shows one; leave empty if not
settings_shown: app default (thinking shown)   # e.g. extended thinking on; leave empty if none
memory: off
refused: no       # yes if the model declined to answer
chat: 3
date: 2026-12-14   # YYYY-MM-DD
---
The rule is that cells of the same colour are joined by a straight line of that colour between them. In Example 1, the two black cells in row 2 are joined across the row, and the two grey cells in column 2 are joined down the column. Example 2 follows the same pattern for the purple pair in column 0, the gold pair in column 5, and the grey pair in column 2.

For the test grid:
- The purple cells are at row 2, columns 3 and 5, so the line fills column 4 in row 2.
- The grey cells are at rows 3 and 5 in column 2, so the line fills row 4 in column 2.

Option C matches this exactly: purple across row 2 from column 3 to column 5, and grey down column 2 from row 3 to row 5. Option A has the wrong purple line, and Option B leaves the grey gap at row 4 unfilled.

Final answer: C