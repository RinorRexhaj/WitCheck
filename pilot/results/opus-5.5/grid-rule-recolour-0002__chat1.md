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
chat: 1
date: 2026-12-14   # YYYY-MM-DD
---
**Rule:** In each example, only the largest connected blue shape turns orange. Every other shape stays blue.

- **Example 1:** The staircase has 6 cells, the L-shape has 4, and the vertical bar has 2. The 6-cell staircase turns orange.
- **Example 2:** The T-shape has 4 cells, the top shape has 3, and the bottom bar has 2. The 4-cell T-shape turns orange.

**Test grid:** The top bar has 3 cells and the left column has 4. The hook-shaped piece on the right has 5 cells: (row 3, cols 5–6), (row 4, col 5) and (row 5, cols 4–5). The hook is the largest, so only it turns orange. That matches Option C.

Final answer: C