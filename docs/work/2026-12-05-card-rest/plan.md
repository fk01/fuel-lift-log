# Plan — today card REST column (tiny tweak)

User: add rest time as a column after REPS, format `##.##`.

1. `train-week.js`: `restMS(e)` → `mm.ss` from `restFor(e)` (shared per-exercise rest, same as the editor / ⏱). Header `SET | REPS | REST | EXERCISE`.
2. `glass-cards.css`: grid `26px 48px 44px 1fr`, gap 8px.
3. Bump `train-week.js?v=24`, `data-io.js?v=138756`, `glass-cards.css?v=132`.
4. Test: header text, rest cell `^\d\d\.\d\d$` = restFor. `npm test`, `after.jpg`.
