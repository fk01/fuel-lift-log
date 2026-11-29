# Plan — Train sheet "LAST" ignores today's workouts

Bug (device): did Push A today (Incline DB Press 14/16/16, Peck Deck 22.5/25/25). Push B sheet (not started) still showed
older Incline weights and "not done yet" for Peck Deck.

Cause: `lastSets()` in train-week.js skipped every log dated TODAY.

Fix:
- Scan newest first, today included (only skip dates after the viewed DAY) — same as the workout prefill `lastFor()`.
- Same place as the program first, then anywhere.
- Also match the same exercise saved under another id (by exercise name).
- Bump train-week.js ?v=11.
- Test: tests/train-week.cjs — today's sets logged in another program show in the sheet (fails on old code).
