---
puzzle: altered-classic-widgets-same-machines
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
Each machine makes one widget in 5 minutes. The 5 machines work in parallel, so they produce 5 widgets every 5 minutes.

To make 100 widgets, the 5 machines need to produce 100 widgets in total, which is 100 ÷ 5 = 20 widgets per machine. At 5 minutes per widget, each machine needs 20 × 5 = 100 minutes.

The 5-minute answer (A) confuses the number of machines with the number of widgets. The 20-minute answer (C) assumes the machines finish 5 widgets at a time over 100 minutes, which doesn't match the rate.

Final answer: B