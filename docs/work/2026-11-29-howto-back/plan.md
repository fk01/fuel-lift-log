# Plan — closing a how-to opened from the exercise library returns to the wrong screen

Bug (device): program sheet → ⇄ Change → library → ▶ how-to → Got it → the program sheet popped up over the library
(library hidden behind it).

Cause: the how-to opens in the shared sheet with `over-lib` (z above the library); `genBack()` restored the previous
sheet content (the program sheet) but kept `over-lib`, so it stayed above the library.

Fix: `genBack()` drops `over-lib` when it restores a previous sheet (only the how-to uses `over-lib`) → the library is
on top again, the program sheet waits underneath. stats-extra.js ?v=138774.
Test: tests/train-week.cjs (fails on old code).
