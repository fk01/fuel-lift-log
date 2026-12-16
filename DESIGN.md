---
name: WeightGram
description: Weightgramming — body, eat, train, today. A content-first dark console for people who lift on their own; the cartoon art is the hero. Everything not listed here follows design/base.DESIGN.md.
colors:
  canvas: "#0b0c0e"      # page background (spotify-dark.css; token --c-deep stays #0a0b0d)
  card: "#181a1d"        # card fill at 62% (spotify-dark.css; token --c-card stays #2b2d31)
  fg: "#d9dadc"          # --c-fg     text
  white: "#ffffff"       # --c-white
  muted: "#a3a6ad"       # --c-muted  secondary text (>=4.5:1)
  dim: "#7a7d82"         # --c-dim    underline fields only
  accent: "#ffc93c"      # --c-accent the one action color
  on-accent: "#000000"   # --c-black
  orange: "#ff8a3d"      # --c-orange status
  red: "#f87171"         # --c-red    status
  cyan: "#2ee6ff"        # --c-cyan   status / live
  green: "#3dff8c"       # --c-green  status / done
typography:
  family: "IBM Plex Sans Thai, system-ui, sans-serif"
  mono: "IBM Plex Mono, ui-monospace, monospace"
  ladder: "12 · 14 · 17 · 21 · 28 · 32 · 40"
spacing: "0 · 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64"
---

# WeightGram design

Everything not listed here: **design/base.DESIGN.md**. References the user chose (principles only; no one else's fonts, colors, branding): `design/references/apple.DESIGN.md`, then `design/references/spotify.DESIGN.md` (content-first dark, mock tab 46 option B; `public/css/spotify-dark.css` loads last and wins over `apple-flat.css`).

## Brand
- **Theme:** dark only. Canvas #0b0c0e, cards #181a1d at 62%, text #d9dadc, accent #ffc93c (text on accent: black). 12 color tokens in `public/css/tokens.css`; alpha = `rgb(var(--c-x-rgb) / a)`.
- **Status colors** (orange, red, cyan, green) mark state only, never decoration.
- **Fonts:** IBM Plex Sans Thai (Thai + English), IBM Plex Mono (tabular numbers: kg, sets, kcal, time).
- **Imagery:** plain dark page backgrounds (no licensed characters — the old `img/comic-*.jpg` panels were removed in review round 3); no character art on login or share cards (plain, user choice); a user photo as background stays optional (More › Background); muscle-map figure; WG barbell mark.
- **Voice:** Thai first; English the same length or shorter.

## Deviations from base (each with why)
- **Type ladder 12/14/17/21/28/32/40, weights 400/700.** Plex Sans Thai ships no 600; 28 for section titles, 32 for screen titles (base: 24/32/40). Display tracking −0.01em (not −0.28px) because Thai uses 0.
- **Body 17 / small 14 / caption 12;** `--t-*` tokens in app.css map onto the ladder.
- **Cards at 62% fill, no border, 8 radius, heavy shadow (0 8px 24px / .5).** The cartoon pattern is brand and the hero; it shows through cards and at 34% behind them. Base says solid `surface`, no shadow.
- **Page header block is transparent** (no card) so the pattern shows fully behind greeting and week strip.
- **Tab bar:** floating bar (inset 14 px from the edges, as app.css), square corners, dark fill, heavy shadow, no blur. Selected tab = accent icon + label + 3 px accent underline (no filled pill).
- **Primary button:** accent pill (radius 500), 44+ tall, small shadow. No gradients, no glow. Segmented controls and chips are pills; stepper/check controls stay round.
- **No tracked or uppercase labels** (even though Spotify uses them): letter-spacing breaks Thai glyph clusters.
- **Stepper pills (`.mk-pill`) keep a 1 px inset outline:** touch-target contrast (`ux-fixes.css`).
- **Set-row steppers (`.st-pm`) are 36 wide × 44 tall, not 44 × 44:** four steppers + two values + tick do not fit 375 px at 44; 36 keeps them from overlapping (WCAG 2.5.8 min 24).
- **Brand wordmark** (login "WEIGHT GRAM") keeps its uppercase tracking.

## Do's and Don'ts

### Do:
- **Do** keep one primary action per screen: flat yellow pill.
- **Do** use the mono numeric face for every number a person compares (kg, sets, kcal, time).
- **Do** give every tappable thing 44 px of height.
- **Do** let state carry the color: live = cyan, done = green, warn = amber, alarm = red (fill or 2 px outline, never glow).
- **Do** write Thai first and keep English the same length or shorter.
- **Do** separate surfaces with the dark ladder (canvas < card < control) and a heavy shadow only on cards and floating bars; never border or blur.
- **Do** use only the type ladder and the spacing scale.

### Don't:
- **Don't** use a light or soft shadow (it vanishes on dark) and never glow.
- **Don't** introduce new accent hues beyond cyan, green, amber and red.
- **Don't** use emoji as icons; use the line icon set.
- **Don't** set functional text under 12 px or inputs under 16 px.
- **Don't** use forced-uppercase or letter-spaced labels (Thai).
- **Don't** put anything busier than the page pattern behind content.
- **Don't** copy Apple or Spotify branding, fonts, SF Pro, Apple blue or Spotify green.
