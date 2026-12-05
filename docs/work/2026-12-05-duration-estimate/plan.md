# Plan — workout minutes estimate (bug)

User: PSH-TUE shows "~30 min" with 5 exercises × 5 sets and 1–3 min rests — clearly wrong.
Cause: most screens used `exercises × 6 min`, ignoring sets and rest. Only the old program list used `estMin` (sets × (40 s + rest)), which also counted a rest after the last set.

1. `programs.js` `estMin(p)`: per exercise `sets × 40 s + (sets − 1) × rest + 60 s` set-up/move; nearest 5 min (min 5); safe on programs without `ex`.
2. Use `estMin` everywhere: `train-week.js` (sheet + card), `home.js`, `locations.js` (2), `program-manager.js` (time + kcal), `getting-started.js`.
3. Bump all touched `?v=`.
4. Test: 5 × 5 sets with rests 3:00/3:00/2:00/1:00/1:00 → 3700 s → `~60 min` on the card. `npm test`.
