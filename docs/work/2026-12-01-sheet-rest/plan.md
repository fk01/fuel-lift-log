# Plan — rest per set in the program sheet (tiny add, user request)
- Exercises tab (option C), opened row: new line `REST / SET  − 1:30 +` under SETS / REPS.
- Same per-exercise setting as ⏱ in the workout: `restCfg[id]` (localStorage `restcfg`, synced in the D1 settings doc), 15 s steps,
  0:15–10:00, default `restDefault()`. Updates in place (no redraw). Shared by every program that has the exercise (as before).
- CSS `.tw-crest`; bump train-week v=18, glass-cards v=126, data-io.
- Test: + rest twice → restCfg = old + 30, shown, persisted. Screenshot `mockup.jpg`.
