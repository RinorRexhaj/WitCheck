---
puzzle: shell-game-swaps-0006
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
The coin ends under the **right** cup.

Tracking the coin's position through each swap (left = 1, middle = 2, right = 3), starting at 2:

- **Swap 1** (1↔3): coin stays at 2 (middle)
- **Swap 2** (2↔3): coin moves to 3 (right)
- **Swap 3** (1↔2): coin stays at 3
- **Swap 4** (1↔3): coin moves to 1 (left)
- **Swap 5** (1↔2): coin moves to 2 (middle)
- **Swap 6** (2↔3): coin moves to 3 (right)
- **Swap 7** (1↔2): coin stays at 3

Final answer: C