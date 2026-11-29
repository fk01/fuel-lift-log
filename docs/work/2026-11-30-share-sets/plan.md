# Plan
User: share card should show how much each set lifted (it showed only the top set per exercise).
- share-ui.js v=3 drawCard: every exercise = name + all its sets, grouped by weight ("20 × 5 · 5   22.5 × 4").
  Lines wrap to the card width; the whole block shrinks (100% → 72%) to fit, then "+n more" if still too long.
  Two-pass layout so the dark gradient starts right above the text.
- Checked 6 and 11 exercises (both fit). `npm test`.
