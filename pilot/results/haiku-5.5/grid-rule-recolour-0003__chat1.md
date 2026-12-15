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
chat: 1
date: 2026-12-15   # YYYY-MM-DD
---
The rule is that the largest connected blue shape turns orange, and every other shape stays blue.

- **Example 1:** The largest shape is the 5-cell L at the top, and it became orange. The 4-cell and 2-cell shapes stayed blue.
- **Example 2:** The largest shape is the 5-cell P-shape, and it became orange. The 3-cell and 2-cell shapes stayed blue.
- **Example 3:** The largest shape is the 5-cell L at the bottom right, and it became orange. The 2×2 block and the 3-cell column stayed blue.

In the test grid there are three separate blue shapes:
- A 5-cell W-shape at the top left
- A 4-cell S-shape in the middle
- A 6-cell shape along the bottom row, including the cell above its right end

The 6-cell bottom shape is the largest, so it should turn orange and the other two should stay blue. Option C does exactly that. Option A turns every shape orange, and Option B turns the 4-cell shape orange instead.

Final answer: C