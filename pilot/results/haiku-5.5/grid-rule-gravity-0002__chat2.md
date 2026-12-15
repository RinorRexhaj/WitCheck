---
puzzle: grid-rule-gravity-0002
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
The rule is gravity: each coloured cell falls straight down until it hits the bottom or another cell, and blue cells stay fixed as obstacles. Cells stack in their columns, with the lowest cell landing first.

Checking this against the examples:
- **Example 1:** The orange cells in columns 0, 2 and 3 fall to the bottom row or stack on the orange cell below. The blue cell is already on the bottom row.
- **Example 2:** The blue cell in column 1 falls to the bottom. The orange cell in column 2 stops on the blue cell, which sits on the orange cell at the bottom.

Applying this to the test grid:
- **Column 0:** The blue cell falls to the bottom, and the green cell lands on top of it.
- **Column 1:** The orange cell falls to the bottom.
- **Column 3:** The orange cell stops on the orange cell at the bottom.
- **Column 4:** The orange cell falls to the bottom.
- **Column 5:** The orange cell falls to the bottom.

The result has green at row 4, column 0, and orange at row 4, column 3. The bottom row reads blue, orange, empty, orange, orange, orange. Option C matches this exactly.

Final answer: C