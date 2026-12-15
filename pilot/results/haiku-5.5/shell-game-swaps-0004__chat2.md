---
puzzle: shell-game-swaps-0004
model_label: haiku-5.5
tier: lightweight
app: claude.ai   # chat app used, e.g. claude.ai, chatgpt.com, gemini.google.com
model_shown: haiku 5.5   # the model name exactly as the app shows it
model_id:         # exact model ID if the app shows one; leave empty if not
settings_shown: app default (thinking shown)   # e.g. extended thinking on; leave empty if none
memory: off
refused: no       # yes if the model declined to answer
chat: 2
date: 2026-12-15   # YYYY-MM-DD
---
Tracking the coin's position (1 = left, 2 = middle, 3 = right), starting at 3:

- Swap 1 (left ↔ middle): coin stays at 3
- Swap 2 (left ↔ right): coin moves to 1
- Swap 3 (middle ↔ right): coin stays at 1
- Swap 4 (left ↔ right): coin moves to 3
- Swap 5 (middle ↔ right): coin moves to 2
- Swap 6 (left ↔ right): coin stays at 2
- Swap 7 (middle ↔ right): coin moves to 3

The coin ends under the right cup.

Final answer: C