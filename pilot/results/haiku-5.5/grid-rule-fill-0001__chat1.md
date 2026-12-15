---
puzzle: grid-rule-fill-0001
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
The rule is that every enclosed empty cavity inside a green outline turns pink, while the green cells and any isolated green cells stay unchanged.

- **Example 1:** The 3×3 ring has one empty centre cell, which becomes pink. The lone green cell at the bottom stays green.
- **Example 2:** The ring has two empty cells in its middle row, both enclosed, and they become pink. The lone green cell at bottom-left stays green.
- **Test:** The green shape is a rectangular ring with a single green cell above it. Its interior is two empty cells stacked vertically (column 3, rows 2 and 3), fully enclosed by green. Those two cells become pink, and everything else stays green.

Option A fills the whole outline in pink, and Option B turns the outline itself pink. Option C keeps the green outline and the isolated top cell, and fills only the enclosed interior in pink, so it matches the rule.

Final answer: C