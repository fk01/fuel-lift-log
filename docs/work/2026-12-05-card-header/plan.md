# Plan — today card column header (option B)

User wants a column header on the Train today card list (e.g. "Set×reps  name"). 4 drafts in `options-ABCD.jpg`; picked **B**: three columns SET | REPS | EXERCISE.

1. `train-week.js`: `<p class="tw-exh">` header (a `<p>`, so `.tw-ex > div` still counts exercises) + rows `02 | 05-08 | name`, numbers via `twPad`.
2. `glass-cards.css`: shared grid `28px 52px 1fr` for header and rows; numbers centered mono; header small caps grey + underline.
3. Bump `train-week.js?v=22`, `data-io.js?v=138754`, `glass-cards.css?v=130`.
4. Test: values `02|08-12`, header text, REPS/EXERCISE header x = column x. `npm test`, `after.jpg`.
