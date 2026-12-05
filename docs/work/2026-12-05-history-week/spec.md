# Spec — History tab: week strip (option 2)

Mockups: `options-ABCD.jpg`, `options-1234.jpg` (picked 2).

- Header: `Nov 2026 ▾` (left) · week range `23–29 Nov` (right).
- Strip: `‹` + 7 days (Mon→Sun: weekday letter, 2-digit date) + `›`. `›` stops at this week. Swipe the strip left/right = later/earlier week.
- Dots: yellow = this program logged that day; silver = another workout that had at least one of this program's exercises. Days without either (and future days) are dim and can't be tapped. Selected day = yellow fill.
- `Nov 2026 ▾` opens a month grid in place (same dots, ‹ › months, no future months). Picking a day folds it back and the strip jumps to that week.
- Opens on the latest day (≤ today) when any of these exercises was done — today in another program counts, as LAST did before.
- Day header: `Sun 29 Nov · Gym [· other program names]` · `6 days ago` / `today` / `yesterday`.
- Tables: every exercise of the program, target `02×05-08` on its own line (no more wrapping), set numbers 01/02. Sets come from this program's log that day, else another program's log with the same exercise (by id or name). Missing: "— not done that day". Exercises logged that day but no longer in the program are added at the end.
- Tap a table → Log a missed workout; on a day this program was logged, it opens on that date with that day's numbers.
- Never logged anything from this program: strip + "No exercise of this program logged yet".
- `✎ Log a missed workout` stays at the bottom.
