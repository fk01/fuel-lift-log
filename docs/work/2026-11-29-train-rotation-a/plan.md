# Plan
1. train-week.js v=6: applyRotation every day; new week() = boxes + card + also today + goal + all programs.
2. CSS v=111.
3. tests/train-week.cjs rewritten for A (boxes, next in line, pick box, unscheduled day). `npm test`.
- smoke.cjs: 3 workout steps used to return early (no open card for the old weekday program) and now run for real with the
  rotation program; fixed to the current UI (−Set / Cancel confirm via the sheet, Skip control, Back/Finish in #wo-top);
  create-from-today finds the new program by key diff (the rotation also adds today's program to the day plan).
