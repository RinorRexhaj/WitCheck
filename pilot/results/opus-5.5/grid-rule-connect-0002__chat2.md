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
chat: 2
date: 2026-12-14   # YYYY-MM-DD
---
The rule: wherever two cells of the same color sit in the same row or column, the gap between them is filled with that color. The segment stays between the two endpoints and does not extend past them.

- **Example 1:** The black cells at columns 0 and 4 of row 2 join into a bar across columns 0–4. The gray cells at rows 3 and 5 of column 2 join into a vertical line.
- **Example 2:** The two purple cells and the two brown cells each join up, and so do the two gray cells.

**Test:** The purple cells at columns 3 and 5 of row 2 should fill columns 3–5. The gray cells at rows 3 and 5 of column 2 should fill rows 3–5.

- **Option A** is wrong because its lines run across the whole grid.
- **Option B** is wrong because it leaves the gap between the gray cells empty.
- **Option C** matches the rule.

Final answer: C