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
chat: 1
date: 2026-12-15   # YYYY-MM-DD
---
Tracking the coin through each swap, using positions Left, Middle, Right:

- Start: coin under Right.
- Swap 1 (L↔R): Right → Left
- Swap 2 (L↔M): Left → Middle
- Swap 3 (L↔R): Middle stays
- Swap 4 (M↔R): Middle → Right
- Swap 5 (L↔M): Right stays
- Swap 6 (L↔R): Right → Left
- Swap 7 (M↔R): Left stays
- Swap 8 (L↔M): Left → Middle
- Swap 9 (M↔R): Middle → Right
- Swap 10 (L↔R): Right → Left

After the 10 swaps the coin is under the Left cup. The half turn makes Left and Right trade places, so the coin ends under the Right cup.

Final answer: C