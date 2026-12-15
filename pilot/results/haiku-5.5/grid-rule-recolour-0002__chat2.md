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
chat: 2
date: 2026-12-14   # YYYY-MM-DD
---
The rule is that the largest connected blue shape turns orange and every other blue shape stays blue.

- **Example 1:** The 6-cell shape in the top-left turns orange. The 4-cell and 2-cell shapes stay blue.
- **Example 2:** The 4-cell shape (one cell up, then three across) turns orange. The 3-cell and 2-cell shapes stay blue.

In the test grid, the largest connected blue shape is the 5-cell one on the right: (row 2, cols 4–5), (row 3, col 4), and (row 4, cols 3–4). It turns orange. The 3-cell top bar and the 4-cell left column stay blue.

Option C matches this result. Options A and B both turn the wrong shapes orange.

Final answer: C