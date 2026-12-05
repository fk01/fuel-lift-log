# Plan — open exercise row: 3 tiles (option B)

User circled the open-row editor in the program sheet: SETS / REPS / REST stepped controls didn't line up, the action row was uneven. 4 drafts in `options-ABCD.jpg`; picked **B**.

1. `train-week.js` exRow (open): `.tw-tiles` with 3 equal `.tw-tile` (label, value, `.tw-pm` − | +). Same data attrs as before (`data-sm/sp`, `data-es`, `data-er`, `data-rest`, `data-rsm/rsp`), so bindEx is unchanged.
   Actions `.tw-icb`: 4 round buttons Change / Up / Down / Remove (SVG trash, no emoji colour).
   Values 2-digit (`05`, `05-08`); typed `08-10` is stored as `8-10`.
2. `glass-cards.css`: drop old `.tw-cs/.tw-st/.tw-ca/.tw-cm/.tw-crest`; add tile + round-button styles.
3. Bump `train-week.js?v=23`, `data-io.js?v=138755`, `glass-cards.css?v=131`.
4. Tests: sets shows `06`, reps `07-09`, typed `08-10` → `8-10`. `npm test`, `after.jpg`.
