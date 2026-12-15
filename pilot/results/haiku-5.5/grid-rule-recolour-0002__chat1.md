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
chat: 1
date: 2026-12-14   # YYYY-MM-DD
---
The rule is that the largest connected blue shape turns orange and the other blue shapes stay blue.

- **Example 1:** The top-left shape has 6 cells and becomes orange. The other shapes have 4 and 2 cells and stay blue.
- **Example 2:** The left shape has 4 cells and becomes orange. The shapes with 3 and 2 cells stay blue.
- **Test:** There are three blue shapes: a top horizontal shape (3 cells), a left vertical shape (4 cells), and a right shape (5 cells: two at the top right, one below them, and two at the bottom). The right shape is the largest, so it should turn orange.

Option A turns the top and left shapes orange as well, so it is wrong. Option B turns the top shape orange, which is the smallest, so it is wrong. Option C keeps the top and left shapes blue and turns only the right 5-cell shape orange, which matches the rule.

Final answer: C