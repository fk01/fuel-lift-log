# Plan — 3-colour palette (user: "ปรับสีให้มีแค่ 3 สี" from a palette reel)
Gray #2B2D31 · Silver #D9DADC · Yellow #FFC93C.
- Mechanical pass over app.css, glass-cards.css, clean-controls.css, modal-theme.css, comic-page-bg.css:
  white fills (`background: #fff`) → yellow (primary pills, today/next box, ticked boxes, progress fills, switch on, tab dot);
  dark text that sat on them → gray; every other white and rgba(255,255,255,a) → silver; near-black / blue-grey surfaces
  (#141518, #26292e, rgba(20,21,24,a) …) → gray. Black stays only as shadow / dim.
- Base: body / login / onboarding background #2B2D31; :root vars; theme-color + manifest colours.
- Main action labels (Start, Ate it, Save, Discard confirm) in yellow.
- Not changed: comic art images, canvas share cards (exported images), inline SVG colours in JS.
- CSS versions bumped. `npm test` + screenshots of every tab.

## Round 2 — Stats charts (user: "กราฟหน้า Stats เปลี่ยนเป็น 3 สีด้วย")
- data = yellow (volume bars, progress line + dots, body-weight line/area, muscle bars, nutrition "hit goal" bars);
  below goal = silver .45; axes / grid / labels = silver tints; surfaces = gray. Chart CSS vars (--series, --up, --line,
  --muted, --surface) set to the palette; hard-coded #ffffff in stats-extra.js / food.js replaced.
- Recovery colours "Greyscale" palette → gray → silver → yellow (ready).
- CSS v=118, stats-extra.js / food.js bumped. `npm test`.

## Round 4 — Today + Eat (2026-11-29)
- Cause of grey recovery figure/bars: old B&W rule `.pal-dots,.rc-chip,.rec-bar,.rec-fig,.rec-leg{filter:grayscale(1)}` in app.css → removed (keeps `.hq-pi.lead`).
- Recovery palette "grey" → silver tints + silver + yellow (ready = yellow).
- Eat macro bars (`.hp-r` Calories/Protein/Carbs/Fat) + food.js bars/rings → yellow.
- BMI zones → silver tints, normal = yellow; chart text/stroke → palette.
- app.css leftovers: orange #ff8a3d/#f97316 → yellow, #9aa0a8/#c9ccd2 → silver, #15171b/#0f1012/#161d28/#0b1220 → gray.
- Audit (te2.cjs: every visible colour on Today/Eat) → 0 off-palette.
- Bump: app.css 2819, glass-cards 119, food/home/stats-extra/data-io.
