# Plan
1. train-week.js openSheet: Exercises tab (rows + bindings) moved into shared `exRow / exHtml / bindEx`; done branch gets tabs Logged / Exercises (`doneTab`, default Logged).
2. `keepNames(id, name)` before Remove / Change: adds missing `names[id]` to logs that have that exercise.
3. CSS `.tw-enote`; bump train-week v=17, glass-cards v=125, data-io.
4. Test (tests/train-week.cjs): done → Exercises → remove the logged exercise → log sets identical, name kept, Logged still shows it.
