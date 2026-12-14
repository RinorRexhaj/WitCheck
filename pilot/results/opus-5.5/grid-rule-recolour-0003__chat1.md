---
puzzle: grid-rule-recolour-0003
model_label: opus-5.5
tier: flagship
app: claude.ai   # chat app used, e.g. claude.ai, chatgpt.com, gemini.google.com
model_shown: opus 5.5   # the model name exactly as the app shows it
model_id:         # exact model ID if the app shows one; leave empty if not
settings_shown: app default (thinking shown)   # e.g. extended thinking on; leave empty if none
memory: off
refused: no       # yes if the model declined to answer
chat: 1
date: 2026-12-14   # YYYY-MM-DD
---
The rule is that **the largest connected blue shape turns orange**, and every other shape stays blue.

**Checking the examples:**
- **Example 1:** The top hook has 5 cells and turns orange. The other shapes have 2 and 4 cells and stay blue.
- **Example 2:** The bottom-left shape has 5 cells and turns orange. The other shapes have 2 and 3 cells and stay blue.
- **Example 3:** The bottom L has 5 cells and turns orange. The square has 4 cells and the column has 3, so both stay blue.

**Test grid, shape sizes:**
- The top-left zigzag has 5 cells.
- The middle shape has 4 cells. It touches the zigzag only diagonally, so it is a separate shape.
- The bottom row plus the cell above its right end has 6 cells. This is the largest.

Only the bottom shape becomes orange, which matches Option C.

Final answer: C