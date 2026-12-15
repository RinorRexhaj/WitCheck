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
chat: 1
date: 2026-12-15   # YYYY-MM-DD
---
Tracking the coin through each swap, using positions Left (1), Middle (2), Right (3):

- **Start:** coin at position 2 (Middle).
- **Swap 1 (1↔3):** coin is at 2, not involved. Stays at 2.
- **Swap 2 (2↔3):** coin moves 2 → 3.
- **Swap 3 (1↔2):** coin is at 3, not involved. Stays at 3.
- **Swap 4 (1↔3):** coin moves 3 → 1.
- **Swap 5 (1↔2):** coin moves 1 → 2.
- **Swap 6 (2↔3):** coin moves 2 → 3.
- **Swap 7 (1↔2):** coin is at 3, not involved. Stays at 3.

The coin ends under the right cup.

Final answer: C