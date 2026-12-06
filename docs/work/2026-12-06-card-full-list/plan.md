# Plan — Today card: whole exercise list, no fold button

User (screenshot, "Show less ⌃" circled): "อยากให้โชว์เต็มๆเลยไม่ต้องมีปุ่มนี้ละ". Tiny tweak → plan only.

1. train-week.js `exList(k)`: render every exercise; drop the `+n more` / `Show less` button, its handler and the `full` set. Bump `train-week.js?v=27`.
2. tests/train-week.cjs: replace the fold/unfold test with "lists every exercise, no fold button".
3. `npm test`, screenshot `after.jpg`, PR, merge, Cloudflare build.
