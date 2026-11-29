# Plan
1. `train-week.js` v=5: rotation(), rotState(), applyRotation() (called before renderPlan / renderHome and on load), strip,
   future queue, rest folding, Skip, short names.
2. CSS v=110: strip + bottom padding.
3. `tests/train-week.cjs`: rotation case (last = first → today = second; Skip → third); Friday ⇄ expects "next in line".
