# Plan: ใส่เซ็ตย้อนหลัง
1. train-week.js: not-started sheet → `✎ Log a missed workout` + tables tappable → `openBackfill(k, focusId, lastSets)`.
2. Editor state `{date, ex:{id:{on, rows:[[kg,reps]], rp}}}`; re-render in place keeps scroll; Cancel → back to sheet.
3. Save → gymlog record `{date, prog, ex, names, loc, pn, back:1}` (merge into same date+prog); past day → clear `dp().rot`
   so today's rotation re-picks (only while no weights logged today).
4. CSS glass-cards.css (`.tw-bf*`, 3-colour); bump train-week.js v=12, glass-cards v=120, data-io.
5. Test tests/train-week.cjs: defaults (yesterday, from last time), fold/tick, +Set, saved record.
