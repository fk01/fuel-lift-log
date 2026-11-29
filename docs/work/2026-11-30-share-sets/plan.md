# Plan
User: share card should show how much each set lifted (it showed only the top set per exercise).
- share-ui.js v=3 drawCard: every exercise = name + all its sets, grouped by weight ("20 × 5 · 5   22.5 × 4").
  Lines wrap to the card width; the whole block shrinks (100% → 72%) to fit, then "+n more" if still too long.
  Two-pass layout so the dark gradient starts right above the text.
- Checked 6 and 11 exercises (both fit). `npm test`.

## Round 2 — "ต้องเห็นภาพ bg ชัดๆด้วย"
- art alpha .38 → .6; shade behind text .88 → .6 (+ text shadow for legibility); the top 30% of the card is art only;
  list shrinks to 72% at most, then "+n more". share-ui.js v=4.
