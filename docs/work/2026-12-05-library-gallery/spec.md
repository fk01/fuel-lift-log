# Spec

Mockup: `options-ABCD.jpg` panel D. After: `after-all.jpg`, `after-swap.jpg`, `after-filter.jpg`.

Layout (top → bottom)
- Title + ✕. Title = "Change exercise" when swapping, "Choose exercise" when adding, "Exercise library" when managing.
- Search box ("Search 1,336 exercises" — live total) + square ⚙ button; yellow badge = active filter count. ⚙ opens the filter panel (category / equipment / target) as pill chips, active = yellow outline.
- Muscle tabs: one horizontally scrolling row, label + mono count, active = bold + yellow underline, auto-scrolled to centre.
- Cards, 2 columns: image 4:3 on white (catalog GIF, `loading="lazy"`; body figure when no demo), ▶ how-to circle in the image's bottom-right (44px hit area), name (2-line clamp), equipment, yellow "in program" line when used.
- Sticky foot: "+ Create exercise" left, "✦ AI prompt" right.

Smart swap
- Change (train sheet, Manage programs, workout editor) passes the current exercise as `like`.
- Library opens on `groupOf(like)`; ranking inside: same primary muscle → shared rare name words (log-idf) → same equipment; stretches last.
- Hint line: "similar to <name> first".

Own exercises without a demo borrow a catalog GIF with the exact same name.
