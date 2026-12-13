---
puzzle: grid-rule-connect-0001
model_label: haiku-5.5
tier: lightweight
app: claude.ai   # chat app used, e.g. claude.ai, chatgpt.com, gemini.google.com
model_shown: haiku 5.5   # the model name exactly as the app shows it
model_id:         # exact model ID if the app shows one; leave empty if not
settings_shown: app default (thinking shown)   # e.g. extended thinking on; leave empty if none
memory: off
refused: no       # yes if the model declined to answer
chat: 2
date: 2026-12-12   # YYYY-MM-DD
---
The rule is to connect same-colored cells that share a row or column with a straight line of that color.

- **Example 1:** The two black cells in the bottom row are joined into one line, and the two purple cells in the rightmost column are joined.
- **Example 2:** The two gray cells in the top row are joined, and the two purple cells in the leftmost column are joined.

In the test grid, the two gray cells share column 4 (rows 2 and 4), so the gap at row 3 gets filled. The two purple cells share row 5 (columns 2 and 6), so columns 2 through 6 of that row become purple.

- **Option A** has the purple line correct but leaves the gray cells unconnected.
- **Option B** has the gray column correct but the purple row has a gap at column 4, and the gray runs through the whole column.
- **Option C** matches: the gray column runs from row 2 to row 4, and the purple row spans columns 2 to 6.

Final answer: C