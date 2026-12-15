---
puzzle: grid-rule-gravity-0003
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
The rule is gravity: every coloured cell falls straight down its column, keeping the order of the coloured cells in that column. The white cells move to the top.

I checked this against both examples. In Example 1, column 3 reads green, orange, orange, white, green from top to bottom and becomes white, green, orange, orange, green. In Example 2, column 1 reads blue, green, white, white and becomes white, white, blue, green.

Applying this to the test grid, the columns become:
- Column 1: white, white, white, orange, blue
- Column 2: white, white, white, white, orange
- Column 3: white, white, white, orange, green
- Column 4: white, white, white, white, blue
- Column 5: white, white, white, green, green

So the output's top three rows are empty, and the bottom two rows are:
- Row 4: orange, white, orange, white, green
- Row 5: blue, orange, green, blue, green

Option B matches this exactly. Option A has coloured cells in the top rows, and Option C has coloured cells in the top rows too.

Final answer: B