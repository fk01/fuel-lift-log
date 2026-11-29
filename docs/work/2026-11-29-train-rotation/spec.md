# Spec
- Rotation = weights programs in weekday order, one step per name (Gym/Condo copies count once).
- Today's weights = the step after the last one logged (any date). Applied once a day on today's plan (dayplan add/del),
  only when today has weights scheduled and nothing is logged yet; Change today / Skip win afterwards.
- Strip "Rotation: Push A ✓ → **Pull A** → Push B → Pull B" above the week.
- Today's card: "Skip to <next>" (replaces Change today for rotation programs).
- Future training days show the following steps ("next in line"); past days with nothing logged fold into
  one "Rest · n days" line (no "missed").
- Names show without the "(Chest, …)" part; that part goes into the card's subtitle.
- Room under the list so the tab bar never covers the last card.
- Today tab uses the same plan → same program.
