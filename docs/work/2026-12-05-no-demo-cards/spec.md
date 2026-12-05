# Spec

- Auto ≈: own exercise with no demo → catalog GIFs in the same muscle group, name similarity = idf-weighted Jaccard of normalised words (machine/leverage → lever, plurals). Best ≥ 0.60 → show that GIF with a yellow "≈" tag top-left (title = catalog name). Not a real demo, so no ▶.
  - "Incline Chest Press Machine" → Lever Incline Chest Press (1.00). "Seated Machine Press" → no confident match → map.
- Muscle map: front/back figure filling the image box, primary yellow, secondary silver, on manga dots; up to 3 muscle names in yellow under it.
- Pick: long-press (500 ms) an own-exercise card, or "Pick demo" in the library edit form → sheet over the library with 9 GIFs (same group, closest names first, current one outlined) + "Use the muscle map instead".
  - Pick → `libUpdate(id, {gif, nogif:0})` = becomes the exercise's real demo everywhere (▶ how-to, train sheet).
  - Map → `{gif:"", nogif:1}`: no auto ≈, no name-borrowed GIF.
- Hint line adds "long-press a card to change its picture" when any such card is on screen.
