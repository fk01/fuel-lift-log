# Plan

1. `train-week.js`: module `hs` state {k, sel, wk, cal, mo}, reset on a fresh `openSheet(k)`; helpers (isW, mine, setsIn, rel, dayLogs, mon); `histHtml()` + `bindHist()`; `table()` sub on own line, 2-digit set numbers, custom empty text; backfill prefills from that day's log.
2. `glass-cards.css`: `.tw-hw/.tw-hwh/.tw-ws/.tw-dd/.tw-wa/.tw-cal/.tw-calh/.tw-cw/.tw-hdh`; `.tw-tb b small` block + nowrap.
3. Bump `train-week.js?v=21`, `data-io.js?v=138753`, `glass-cards.css?v=129`.
4. Test: default day, dots (yellow/silver, unrelated day disabled), › limit, tap day, month view pick, tap table → backfill on that date with its numbers. Update the old History checks.
5. `npm test`, screenshots.
