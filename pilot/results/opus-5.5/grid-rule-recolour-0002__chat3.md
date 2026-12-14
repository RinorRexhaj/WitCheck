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
chat: 3
date: 2026-12-14   # YYYY-MM-DD
---
The rule is that **the largest connected shape turns orange, and every other shape stays blue.**

**Example 1:** The staircase in the top-left has 6 cells and is the largest, so it turns orange. The 4-cell shape on the right and the 2-cell bar on the left stay blue.

**Example 2:** The T-shape has 4 cells and is the largest, so it turns orange. The 3-cell shape at the top and the 2-cell bar at the bottom stay blue.

**Test grid:**
- The bar along the top has 3 cells.
- The vertical bar on the left has 4 cells.
- The hook shape on the right has 5 cells: (2,4), (2,5), (3,4), (4,3) and (4,4). It is the largest.

So only the right-hand hook should turn orange. Option C shows exactly that.

Final answer: C