---
puzzle: grid-rule-connect-0002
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
In each example, two cells of the same colour that share a row or column are joined by filling every cell between them, and the endpoints stay coloured. Nothing extends past the endpoints.

- **Example 1:** The black cells in row 3 (columns 1 and 5) become a bar across columns 1–5. The gray cells in column 3 (rows 4 and 6) become a bar down rows 4–6.
- **Example 2:** Purple fills rows 1–3 of column 1, brown fills rows 2–6 of column 6, and gray fills rows 4–6 of column 3.

**Applying it to the test grid:**
- The purple cells in row 3 sit at columns 4 and 6, so columns 4–6 fill with purple.
- The gray cells in column 3 sit at rows 4 and 6, so rows 4–6 fill with gray.

Option C matches this exactly. Option A extends the lines past their endpoints, and Option B leaves the gray gap unfilled.

Final answer: C