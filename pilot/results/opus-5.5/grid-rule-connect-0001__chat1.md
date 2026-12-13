---
puzzle: grid-rule-connect-0001
model_label: opus-5.5
tier: flagship
app:   claude.ai           # chat app used, e.g. claude.ai, chatgpt.com, gemini.google.com
model_shown:    opus 5.5  # the model name exactly as the app shows it
model_id:         # exact model ID if the app shows one; leave empty if not
settings_shown: app default (thinking shown)   # e.g. extended thinking on; leave empty if none
memory: off
refused: no       # yes if the model declined to answer
chat: 1
date: 2026-12-12             # YYYY-MM-DD
---
The rule is that two cells of the same colour in the same row or column get joined by a line of that colour.

Example 1: the two black cells in the bottom row are connected horizontally. The two purple cells in the right column are connected vertically.
Example 2: the two gray cells in the top row are connected. The two purple cells in the left column are connected.

Test:

The two gray cells in column 4 (rows 2 and 4) get joined, so the gap between them is filled with gray.
The two purple cells in row 5 (columns 2 and 6) get joined, so the whole span from column 2 to column 6 becomes purple.

Option C matches this. Option A leaves the gray gap unfilled. Option B extends the lines past the endpoints, across the whole grid.

Final answer: C