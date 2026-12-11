---
name: WeightGram
description: Weightgramming — body, eat, train, today. A calm, flat, dark console for people who lift on their own. Everything not listed here follows design/base.DESIGN.md.
colors:
  canvas: "#0a0b0d"      # --c-deep   page background
  card: "#2b2d31"        # --c-card   surface blocks (used at 72%)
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

Everything not listed here: **design/base.DESIGN.md** (Apple-inspired baseline). Reference extraction the user liked: `design/references/apple.DESIGN.md` (principles only; no Apple fonts, blue, branding).

## Brand
- **Theme:** dark only. Canvas #0a0b0d, cards #2b2d31, text #d9dadc, accent #ffc93c (text on accent: black). 12 color tokens in `public/css/tokens.css`; alpha = `rgb(var(--c-x-rgb) / a)`.
- **Status colors** (orange, red, cyan, green) mark state only, never decoration.
- **Fonts:** IBM Plex Sans Thai (Thai + English), IBM Plex Mono (tabular numbers: kg, sets, kcal, time).
- **Imagery:** per-page cartoon pattern (`img/comic-*.jpg`), inverted, screen blend, 20% opacity behind every main page; muscle-map figure; WG barbell mark.
- **Voice:** Thai first; English the same length or shorter.

## Deviations from base (each with why)
- **Type ladder 12/14/17/21/28/32/40, weights 400/700.** Plex Sans Thai ships no 600; 28 for section titles, 32 for screen titles (base: 24/32/40). Display tracking −0.01em (not −0.28px) because Thai uses 0.
- **Body 17 / small 14 / caption 12;** `--t-*` tokens in app.css map onto the ladder.
- **Cards at 72% fill, no border, 12 radius.** The cartoon pattern is brand; it must show faintly through cards. Base says solid `surface`.
- **Page header block is transparent** (no card) so the pattern shows fully behind greeting and week strip.
- **Tab bar:** floating pill, card fill, 1 px hairline, no blur (base nav: blur). Selected tab = accent pill with its label.
- **Primary button:** flat accent pill, 48 tall. No gradients, no glow.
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
- **Do** separate surfaces with color, not shadow, border or blur.
- **Do** use only the type ladder and the spacing scale.

### Don't:
- **Don't** put glow or shadow on any card.
- **Don't** introduce new accent hues beyond cyan, green, amber and red.
- **Don't** use emoji as icons; use the line icon set.
- **Don't** set functional text under 12 px or inputs under 16 px.
- **Don't** use forced-uppercase letter-spaced labels.
- **Don't** put anything busier than the page pattern behind content.
- **Don't** copy Apple branding, SF Pro or Apple blue.
