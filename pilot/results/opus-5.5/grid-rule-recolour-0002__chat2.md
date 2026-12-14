---
puzzle: grid-rule-recolour-0002
model_label: opus-5.5
tier: flagship
app: claude.ai   # chat app used, e.g. claude.ai, chatgpt.com, gemini.google.com
model_shown: opus 5.5   # the model name exactly as the app shows it
model_id:         # exact model ID if the app shows one; leave empty if not
settings_shown: app default (thinking shown)   # e.g. extended thinking on; leave empty if none
memory: off
refused: no       # yes if the model declined to answer
chat: 2
date: 2026-12-14   # YYYY-MM-DD
---
The rule is: **the largest connected blue shape turns orange, and all other shapes stay blue.**

**Checking the examples:**
- **Example 1:** The staircase in the top-left has 6 cells. The other shapes have 4 and 2 cells. Only the staircase turns orange.
- **Example 2:** The T-shape has 4 cells. The other shapes have 3 and 2 cells. Only the T-shape turns orange.

**Applying it to the test grid:**
- The horizontal bar in the top row has 3 cells.
- The vertical bar on the left has 4 cells.
- The hook shape on the right has 5 cells.

The hook is the largest, so it turns orange and the other two shapes stay blue. That matches Option C.

Final answer: C