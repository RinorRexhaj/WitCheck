---
puzzle: grid-rule-recolour-0003
model_label: haiku-5.5
tier: lightweight
app: claude.ai   # chat app used, e.g. claude.ai, chatgpt.com, gemini.google.com
model_shown: haiku 5.5   # the model name exactly as the app shows it
model_id:         # exact model ID if the app shows one; leave empty if not
settings_shown: app default (thinking shown)   # e.g. extended thinking on; leave empty if none
memory: off
refused: no       # yes if the model declined to answer
chat: 3
date: 2026-12-15   # YYYY-MM-DD
---
The rule is that the largest connected blue shape turns orange and every other shape stays blue.

- **Example 1:** The five-cell L-shape at the top turns orange. The two-cell and four-cell shapes stay blue.
- **Example 2:** The five-cell shape in the lower left turns orange. The two-cell and three-cell shapes stay blue.
- **Example 3:** The five-cell L-shape turns orange. The four-cell square and the three-cell column stay blue.

In the test grid, the connected shapes are:
- a five-cell shape at the top left
- a four-cell shape in the middle
- a six-cell shape at the bottom (the row of five plus the cell above its right end)

The six-cell bottom shape is the largest, so it should turn orange and the other two should stay blue. Option C does exactly this. Option A also turns the top-left and middle shapes orange, and Option B turns the middle shape orange instead of the bottom one.

Final answer: C