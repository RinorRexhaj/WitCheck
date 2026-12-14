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
chat: 2
date: 2026-12-14   # YYYY-MM-DD
---
The rule: **the largest connected blue shape turns orange**, and every other shape stays blue.

**Checking the examples (orthogonal connections only):**
- **Example 1:** The top shape has 5 cells, the bottom shape has 4 and the left column has 2. The 5-cell shape turns orange.
- **Example 2:** The middle-left shape has 5 cells, the right shape has 3 and the top-left bar has 2. The 5-cell shape turns orange.
- **Example 3:** The L-shape has 5 cells, the top square has 4 and the left column has 3. The 5-cell shape turns orange.

**Test grid:**
- The top-left shape, made of (0,1), (0,2), (1,0), (1,1) and (2,0), has 5 cells.
- The middle shape, made of (2,2), (2,3), (3,1) and (3,2), has 4 cells. It touches the top-left shape only diagonally, so the two are separate.
- The bottom shape, made of the full bottom row (5,0)–(5,4) plus (4,4), has 6 cells.

The bottom shape is the largest, so it turns orange and the others stay blue. That matches Option C.

Final answer: C