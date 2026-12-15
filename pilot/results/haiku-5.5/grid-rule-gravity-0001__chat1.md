---
puzzle: grid-rule-gravity-0001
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
The rule is gravity: within each column, the coloured cells fall straight down to the bottom, keeping their top-to-bottom order. I checked this against both worked examples, and it holds in every column.

Applying it to the test grid gives:

```
. . . . . .
. . . . . .
. . . . . B
. G . . . O
. B B . . G
. O B B G O
```

Option C matches this exactly. Options A and B both have coloured cells in the top row, which gravity rules out.

Final answer: C