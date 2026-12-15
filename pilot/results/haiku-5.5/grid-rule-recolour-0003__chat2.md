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
chat: 2
date: 2026-12-15   # YYYY-MM-DD
---
The rule is that the largest connected group of blue cells turns orange, and every other cell stays blue.

- **Example 1:** The largest group is the 5-cell shape across the top (row 3 cols 3-6 plus the cell below the right end). It becomes orange. The 4-cell and 2-cell groups stay blue.
- **Example 2:** The largest group is the 5-cell shape in the lower left. It becomes orange. The 3-cell group on the right and the 2-cell group at the top stay blue.
- **Example 3:** The largest group is the 5-cell L-shape along the bottom. It becomes orange. The 4-cell square and the 3-cell vertical bar stay blue.

**Test grid:** The groups are:
- Top-left group: 5 cells
- Middle group: 4 cells
- Bottom group: 6 cells (the full bottom row plus the cell above its right end)

The 6-cell bottom group is the largest, so it becomes orange and everything else stays blue. Option A is entirely orange, Option B turns the middle group orange instead of the bottom one, and Option C turns only the bottom group orange.

Final answer: C