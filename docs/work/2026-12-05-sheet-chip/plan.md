# Plan

1. `train-week.js` exRow: build `.tw-chip` (how button + `.tw-cx`) before `.tw-ct` (name + `.tw-cv` chevron); pad numbers with `/\d+/g → padStart(2,"0")`.
2. `glass-cards.css`: grid 112px | 1fr, chip pill styles, how-btn as the chip's left segment.
3. Bump `train-week.js?v=19`, `data-io.js?v=138751`, `glass-cards.css?v=127`.
4. Test: chip text 2-digit, fits, ▶ + names + chip widths line up with a long name and a 10-15 range.
5. `npm test`, screenshots `after.jpg`, `after-open.jpg`.
