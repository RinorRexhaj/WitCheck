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
chat: 2
date: 2026-12-14   # YYYY-MM-DD
---
Each example joins pairs of same-colored cells with a straight line of that color, filling every cell between them.

- **Example 1:** The two black cells in row 2 are joined across the row. The two gray cells in column 2 are joined down the column.
- **Example 2:** The purple pair in column 0 and the brown pair in column 5 are each joined vertically. The gray pair in column 2 is joined too.

For the test grid:
- The purple cells at row 2, columns 3 and 5, are joined, so the purple line runs across columns 3–5 of row 2.
- The gray cells at row 3 and row 5, column 2, are joined, so gray fills row 4 of column 2 as well.

Option C matches this. Option A has the gray line extending above row 2 and the purple line running the full width. Option B leaves the gap in the gray column unfilled.

Final answer: C