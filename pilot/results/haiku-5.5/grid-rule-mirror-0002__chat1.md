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
chat: 1
date: 2026-12-14   # YYYY-MM-DD
---
The rule is a left-right mirror. Each coloured cell is copied to the position mirrored across the grid's vertical centre line, and the original stays in place.

- **Example 1:** The orange cell in column 0 appears in column 5, the blue cell in column 1 appears in column 4, and the green cells in column 2 appear in column 3.
- **Example 2:** The pink cell in column 0 appears in column 5, the blue cell in column 2 appears in column 3, and the green cell in column 2 appears in column 3.

Applying this to the test grid:

- Row 2 has blue in columns 0 and 1, so the mirrored blue cells go in columns 5 and 4. The result is blue in columns 0, 1, 4 and 5.
- Row 4 has pink in column 1, so the mirrored pink cell goes in column 4. The result is pink in columns 1 and 4.

Option B matches this exactly. Option A has the wrong cells, and Option C has blue in columns 3 and 4 instead of 4 and 5.

Final answer: B