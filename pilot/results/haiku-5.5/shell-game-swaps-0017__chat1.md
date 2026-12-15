---
puzzle: shell-game-swaps-0017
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
The coin starts under the left cup. Tracking it through each swap:

1. **Swap 1** (middle ↔ right): coin stays **Left**.
2. **Swap 2** (left ↔ right): coin moves to **Right**.
3. **Swap 3** (left ↔ middle): coin stays **Right**.
4. **Swap 4** (middle ↔ right): coin moves to **Middle**.
5. **Swap 5** (left ↔ right): coin stays **Middle**.
6. **Swap 6** (middle ↔ right): coin moves to **Right**.
7. **Swap 7** (left ↔ middle): coin stays **Right**.
8. **Swap 8** (left ↔ right): coin moves to **Left**.

After the eight swaps, the coin is under the left cup. Turning the tray half a turn makes the left and right cups trade places, so the coin ends up under the right cup. The middle cup is unaffected.

Final answer: C