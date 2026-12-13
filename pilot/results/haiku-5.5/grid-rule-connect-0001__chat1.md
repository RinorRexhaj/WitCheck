---
puzzle: grid-rule-connect-0001
model_label: haiku-5.5
tier: lightweight
app: claude.ai   # chat app used, e.g. claude.ai, chatgpt.com, gemini.google.com
model_shown: haiku 5.5   # the model name exactly as the app shows it
model_id:         # exact model ID if the app shows one; leave empty if not
settings_shown: app default (thinking shown)   # e.g. extended thinking on; leave empty if none
memory: off
refused: no       # yes if the model declined to answer
chat: 1
date: 2026-12-12   # YYYY-MM-DD
---
The rule is to connect pairs of same-colored cells that share a row or column by filling the cells between them.

- **Example 1:** The two purple cells in the right column are joined vertically, and the two black cells in the bottom row are joined horizontally.
- **Example 2:** The two gray cells in the top row are joined horizontally, and the two purple cells in the left column are joined vertically.
- **Test:** The gray cells in column 4 (rows 2 and 4) should be joined vertically, filling the cell between them. The purple cells in row 5 (columns 2 and 6) should be joined horizontally, filling the cells between them.

Option A leaves the gray gap unfilled. Option B extends the gray line through the whole column and adds purple cells beyond the pair. Option C fills the gray gap and joins the purple cells across the row, with nothing extra.

Final answer: C