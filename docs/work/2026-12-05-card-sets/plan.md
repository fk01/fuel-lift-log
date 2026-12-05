# Plan — today card: sets column first (tiny tweak)

User circled the right-aligned `2×5-8 / 2×8-12` column on the Train today card: it is ragged. Match the program sheet (option C, PR #409).

1. `train-week.js`: card list rows = `<span class="tw-xs">02×08-12</span><span>name</span>`; shared `twPad()` pads every number to 2 digits (also used by the sheet chip).
2. `glass-cards.css`: row grid `auto | 1fr`, `.tw-xs` fixed `8ch` mono → names start at the same x.
3. Bump `train-week.js?v=20`, `data-io.js?v=138752`, `glass-cards.css?v=128`.
4. Test: card shows `02×08-12` / `03×10-15`, names line up. `npm test`. Screenshot `after.jpg`.
