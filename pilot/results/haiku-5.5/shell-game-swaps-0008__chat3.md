---
puzzle: shell-game-swaps-0008
model_label: haiku-5.5
tier: lightweight
app: claude.ai   # chat app used, e.g. claude.ai, chatgpt.com, gemini.google.com
model_shown: haiku 5.5   # the model name exactly as the app shows it
model_id:         # exact model ID if the app shows one; leave empty if not
settings_shown: app default (thinking shown)   # e.g. extended thinking on; leave empty if none
memory: off
refused: no       # yes if the model declined to answer
chat: 3
date: 2026-12-15   # YYYY-MM-DD
---
The coin ends under the **left** cup.

Tracking the coin through each swap (positions are left, middle, right):

- **Start:** coin under left.
- **Swap 1 (left ↔ right):** coin moves to right.
- **Swap 2 (left ↔ middle):** coin stays on right.
- **Swap 3 (middle ↔ right):** coin moves to middle.
- **Swap 4 (left ↔ right):** coin stays on middle.
- **Swap 5 (middle ↔ right):** coin moves to right.
- **Swap 6 (left ↔ middle):** coin stays on right.

After six swaps, the coin is under the right cup. The half-turn makes left and right trade places, so the coin moves to the left.

Final answer: A