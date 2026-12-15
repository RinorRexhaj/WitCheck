---
puzzle: grid-rule-mirror-0002
model_label: haiku-5.5
tier: lightweight
app: claude.ai   # chat app used, e.g. claude.ai, chatgpt.com, gemini.google.com
model_shown: haiku 5.5   # the model name exactly as the app shows it
model_id:         # exact model ID if the app shows one; leave empty if not
settings_shown: app default (thinking shown)   # e.g. extended thinking on; leave empty if none
memory: off
refused: no       # yes if the model declined to answer
chat: 2
date: 2026-12-14   # YYYY-MM-DD
---
Each shape is mirrored left-to-right across the vertical centre line of the grid. A cell in column c moves to column 5 − c, and the colour stays the same.

- **Example 1:** the orange column 0 becomes columns 0 and 5, the blue column 1 becomes columns 1 and 4, and the green cells in column 2 gain copies in column 3.
- **Example 2:** the pink cell at column 0 gains a copy at column 5, and the blue and green cells in columns 0 and 2 gain copies in columns 5 and 3.

Applying this to the test grid:
- The blue cells at (row 1, col 0) and (row 1, col 1) gain mirrors at columns 5 and 4, giving blue at columns 0, 1, 4 and 5 in row 1.
- The pink cell at (row 3, col 1) gains a mirror at column 4, giving pink at columns 1 and 4 in row 3.

Option B matches this exactly. Option A has the wrong blue and pink positions, and Option C has blue at columns 3 and 4 instead of 4 and 5.

Final answer: B