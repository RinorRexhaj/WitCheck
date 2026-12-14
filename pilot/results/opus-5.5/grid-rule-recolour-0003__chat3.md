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
chat: 3
date: 2026-12-14   # YYYY-MM-DD
---

The rule is that **the largest connected blue shape turns orange**, and every other shape stays blue. Cells count as connected when they share an edge.

**Checking the examples:**
- **Example 1:** The shapes have 5, 4 and 2 cells. The 5-cell top shape (a row of four plus one cell hanging down) turns orange.
- **Example 2:** The shapes have 5, 3 and 2 cells. The 5-cell middle-left shape turns orange.
- **Example 3:** The shapes have 5, 4 and 3 cells. The 5-cell L-shape at the bottom right turns orange.

**Test grid:**
- The top-left shape is (0,1), (0,2), (1,0), (1,1), (2,0), so it has 5 cells.
- The middle shape is (2,2), (2,3), (3,1), (3,2), so it has 4 cells.
- The bottom shape is the row (5,0)–(5,4) plus (4,4), so it has 6 cells.

The bottom shape is the largest, so it alone turns orange. That matches Option C.

Final answer: C