---
puzzle: grid-rule-connect-0001
model_label: sonnet-5.5
tier: balanced
app: claude.ai   # chat app used, e.g. claude.ai, chatgpt.com, gemini.google.com
model_shown: sonnet 5.5   # the model name exactly as the app shows it
model_id:         # exact model ID if the app shows one; leave empty if not
settings_shown: app default (thinking shown)   # e.g. extended thinking on; leave empty if none
memory: off
refused: no       # yes if the model declined to answer
chat: 1
date: 2026-12-12   # YYYY-MM-DD
---
Each example follows the same rule: **when two cells of the same colour share a row or column, the cells between them are filled with that colour.** The lines stop at those two cells and don't extend to the edge of the grid.

- **Example 1:** The two black cells in the bottom row are joined, and so are the two purple cells in the right column.
- **Example 2:** The two gray cells in the top row are joined, and so are the two purple cells in the left column.

Applying this to the test grid (rows counted from the top, columns from the left):

- **Gray:** The cells in column 4 at rows 2 and 4 are joined, so row 3 is filled.
- **Purple:** The cells in row 5 at columns 2 and 6 are joined, so columns 3–5 are filled.

Option C shows exactly this. Option A leaves the gray gap unfilled, and Option B extends both lines past their endpoints.

Final answer: C