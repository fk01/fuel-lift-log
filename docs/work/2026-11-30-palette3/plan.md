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
