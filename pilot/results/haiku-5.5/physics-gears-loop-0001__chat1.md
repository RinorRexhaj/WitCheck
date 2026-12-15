---
puzzle: physics-gears-loop-0001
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
Gears A, B, C, D, and E form a closed loop of five meshing gears: A meshes with B and E, B with C, C with D, and D with E.

In a meshing pair, neighboring gears turn in opposite directions. Following the ring from A:
- A turns counter-clockwise.
- B turns clockwise.
- C turns counter-clockwise.
- D turns clockwise.
- E turns counter-clockwise.

For the ring to move, A would have to turn clockwise to match E's counter-clockwise direction. But the attempted motion has A turning counter-clockwise, so the two requirements conflict. An odd-numbered closed ring of meshing gears is locked, so the gears can't turn. Gear C can't turn either.

Final answer: A