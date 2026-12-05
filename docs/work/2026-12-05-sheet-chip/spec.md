# Spec — chip in front (option C)

Mockup: `options-ABCD.jpg` (picked C).

- Each line: `[▶ | 02×08-12]` chip, then the name, then `›` (`⌃` when open).
- Chip is fixed width (112px): ▶ on the left (how-to, or the no-demo sheet), sets×reps on the right, centered, monospace.
- Every number in the chip is padded to 2 digits: `2×8-12` → `02×08-12`, `3×10-15` → `03×10-15`. Display only; the program keeps its own values and the editor still shows `8-12`.
- Row number (01, 02…) dropped from the line.
- Tapping the sets text or the name opens/closes the line, as before. Open line: chip border + text yellow.
- Long names wrap under themselves; chip and ▶ stay in the same column on every row.
