# Plan
User: share card should show how much each set lifted (it showed only the top set per exercise).
- share-ui.js v=3 drawCard: every exercise = name + all its sets, grouped by weight ("20 × 5 · 5   22.5 × 4").
  Lines wrap to the card width; the whole block shrinks (100% → 72%) to fit, then "+n more" if still too long.
  Two-pass layout so the dark gradient starts right above the text.
- Checked 6 and 11 exercises (both fit). `npm test`.

## Round 2 — "ต้องเห็นภาพ bg ชัดๆด้วย"
- art alpha .38 → .6; shade behind text .88 → .6 (+ text shadow for legibility); the top 30% of the card is art only;
  list shrinks to 72% at most, then "+n more". share-ui.js v=4.

## Round 3 — user picked draft C (tables)
- drawCard: each exercise = small table SET · KG · REPS, two columns; top 30% art only; shrink to 72% then "+n more".
- drawArt(): invert the comic art with a "difference" fill + "saturation" greyscale instead of ctx.filter — iOS Safari
  ignores ctx.filter, which is why the card on the phone had a light grey background with black lines. Run card uses it too.
- share-ui.js v=5. Checked with the real Push A data (6 × 3 sets) and 11 exercises. `npm test`.

## Round 4 (ข้าม 1–2) — weights always one decimal: 25.0 · 25.5 (BW stays). Column header follows the exercise unit (KG / LB). v=6.

## Round 5 (ข้าม 1–2) — "##.#": weights padded to two digits + one decimal (05.0, 15.0, 22.5; 100.0 unchanged). v=7.
- Reps as ## too (05, 08, 12). v=8.
