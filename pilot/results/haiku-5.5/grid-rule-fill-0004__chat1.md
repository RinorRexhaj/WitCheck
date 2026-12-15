---
puzzle: grid-rule-fill-0004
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
The rule is that each hollow green rectangle gets its empty interior filled with pink, while the green outline and any separate green cells stay the same.

- **Example 1:** The 3×4 green ring has a 2×2 empty interior, which becomes pink. The lone green cell at the bottom is unchanged.
- **Example 2:** The 4×3 green ring has a 2×1 empty interior, which becomes pink.
- **Test:** The green ring spans rows 3–5 and columns 3–6, with a 1×2 empty interior in the middle row. Filling that interior with pink gives the grid in Option C.

Option A has a solid pink block with no green border, so it drops the outline. Option B is the test grid with its interior left white, so the rule wasn't applied.

Final answer: C