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
chat: 1
date: 2026-12-14   # YYYY-MM-DD
---
Each example fills in the gap between two cells of the same colour that share a row or column, and leaves the other cells unchanged.

- **Example 1:** the two black cells in row 2 (columns 0 and 4) become a full black bar across columns 0–4. The grey cells are untouched.
- **Example 2:** the purple cells in column 0 (rows 0 and 2) fill rows 0–2. The brown cells in column 5 (rows 1 and 4) fill rows 1–4. The grey cells are untouched.

Applying this to the test grid:

- The purple cells at (row 2, col 3) and (row 2, col 5) are joined, so columns 3–5 of row 2 become purple.
- The grey cells at (row 3, col 2) and (row 5, col 2) are joined, so row 4 of column 2 also becomes grey.

Checking the options:

- **Option A** has extra grey cells in rows 0–1 and a full purple row, so it doesn't match.
- **Option B** has the purple bar correct but leaves the grey cell at row 4, column 2 empty, so it doesn't match.
- **Option C** has the purple bar across columns 3–5 of row 2 and grey filled in column 2 from row 3 to row 5. This matches.

Final answer: C