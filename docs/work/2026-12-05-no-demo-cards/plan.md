# Plan

1. exercise-library.js: `gifNorm`, `gifIx` (idf + per-group catalog lists, memo), `gifCands`, `simGif`, `libMap`, `openGifPick`, `libHold`; `libCard` uses them; edit form gets a demo row + "Pick demo"; `gifOf` respects `nogif`.
2. glass-cards.css: ≈ tag, map, picker grid; figure frame off; no iOS image callout on long-press.
3. Tests (train-week.cjs): ≈ vs map, long-press opens picker over the library, pick saves `gif` and the card shows it.
4. Bump `?v=`, `npm test`, PR, merge, Cloudflare build.
