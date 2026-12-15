---
puzzle: shell-game-swaps-0001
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
The coin ends up under the **right** cup.

Tracking the coin through the swaps (L = left, M = middle, R = right, starting at R):

1. Swap 1 (L↔R): coin R → L
2. Swap 2 (L↔M): coin L → M
3. Swap 3 (L↔R): coin stays at M
4. Swap 4 (M↔R): coin M → R
5. Swap 5 (L↔M): coin stays at R
6. Swap 6 (L↔R): coin R → L
7. Swap 7 (M↔R): coin stays at L
8. Swap 8 (L↔M): coin L → M
9. Swap 9 (M↔R): coin M → R
10. Swap 10 (L↔R): coin R → L

After the tenth swap the coin is under the left cup. Turning the tray half a turn swaps left and right, so the coin moves to the right cup.

Final answer: C