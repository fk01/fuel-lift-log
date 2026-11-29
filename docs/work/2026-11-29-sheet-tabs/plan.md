# Plan
1. train-week.js `openSheet(k, tab)`: tabs + Exercises rows (inline inputs, ↑↓⇄🗑), + Add (openLib onPick), Full editor (pmOnly + pmReturn); History = old body.
2. redraw keeps scroll; saveProgs + renderGym each change.
3. CSS `.tw-tabs`, `.tw-er`… (3 colours). Bump train-week v=13, glass-cards v=121, data-io.
4. tests/train-week.cjs: old sheet tests click History; new test for Exercises tab.

## Round 2 — UI option C (user choice from A–D, `options-ABCD.jpg`)
- Tabs = text + yellow underline.
- One line per exercise `01  Name  3×8 ›`; tap → that one opens (yellow outline): SETS − n + · REPS − n + (reps typable, + / − shifts a range 6-8 → 7-9) · ⇄ Change · ↑ ↓ Move · 🗑 Remove. One open at a time; stays open after edits/moves.
- Bump train-week v=14, glass-cards v=122. Test rewritten for the new rows. Screenshot `mockup-C.jpg`.
