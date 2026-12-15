---
puzzle: grid-rule-recolour-0002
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
The rule is that the largest connected blue shape turns orange and the other blue shapes stay blue.

- **Example 1:** The shapes have 6, 4 and 2 cells. The 6-cell top-left shape turns orange.
- **Example 2:** The shapes have 3, 4 and 2 cells. The 4-cell shape turns orange.

In the test grid, the blue shapes are:
- Top row: 3 cells
- Left column: 4 cells
- Right-hand shape: 5 cells, made of (row 2, cols 4–5), (row 3, col 4), and (row 4, cols 3–4)

The 5-cell right-hand shape is the largest, so it should become orange and the other two should stay blue. Option C matches this. Option A turns everything orange, and Option B turns the top row orange and the 5-cell shape blue.

Final answer: C