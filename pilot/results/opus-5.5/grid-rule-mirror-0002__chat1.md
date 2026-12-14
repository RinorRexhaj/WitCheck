---
puzzle: grid-rule-mirror-0002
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
The rule is a **left-to-right mirror**. Each coloured cell is copied to the matching position across the grid's vertical centre line.

- **Example 1:** orange in column 1 is copied to column 6, blue in column 2 to column 5, and green in column 3 to column 4.
- **Example 2:** pink and blue in column 1 are copied to column 6, and the blue/green in column 3 to column 4.

**Test grid (6 columns):**
- The blue cells in columns 1–2 of row 2 mirror to columns 5–6.
- The pink cell in column 2 of row 4 mirrors to column 5.

Option B matches this exactly. Option C shifts the blue copy one column to the left, and Option A moves cells to the wrong rows.

Final answer: B