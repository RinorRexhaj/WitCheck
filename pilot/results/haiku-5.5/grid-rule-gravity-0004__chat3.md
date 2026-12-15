---
puzzle: grid-rule-gravity-0004
model_label: haiku-5.5
tier: lightweight
app: claude.ai   # chat app used, e.g. claude.ai, chatgpt.com, gemini.google.com
model_shown: haiku 5.5   # the model name exactly as the app shows it
model_id:         # exact model ID if the app shows one; leave empty if not
settings_shown: app default (thinking shown)   # e.g. extended thinking on; leave empty if none
memory: off
refused: no       # yes if the model declined to answer
chat: 3
date: 2026-12-14   # YYYY-MM-DD
---
The rule is that every coloured cell falls straight down its column until it lands on the bottom or on another cell, keeping the order of the cells in each column. Example 2 confirms this: the green cells in columns 0, 1 and 2 and the blue cell in column 3 all drop to the bottom row.

Applying this to the test grid, column by column from the top:
- **Column 0** (G, O) → O sits above G at the bottom, so rows 3–4 are G, O.
- **Column 1** (B, G) → rows 3–4 are B, G.
- **Column 2** is empty.
- **Column 3** (O, B, B) → rows 2–4 are O, B, B.
- **Column 4** (O, G) → rows 3–4 are O, G.

The resulting grid has its top two rows empty, row 2 with only an orange cell in column 3, row 3 as G, B, _, B, O, and row 4 as O, G, _, B, G. Option B matches this exactly. Option A has coloured cells in the top row, and Option C has blue in row 2 where the result has orange.

Final answer: B