# Base Design System (fk01) — inspired by Apple

Baseline for every fk01 project. Installed by the Working Policy at `design/base.DESIGN.md`; do not edit it in a project (change it in fk01/working-policy). Each project's own `DESIGN.md` keeps only its brand (colors, fonts, theme, imagery) and any deliberate deviation from this file.

Source: structure and proportions learned from apple.com/th (measured 2026-12-11), cleaned and adapted. It borrows principles, not Apple's brand: no Apple fonts, logos, product imagery or copy.

## 1. Atmosphere

Clean, calm, premium, content first. Generous whitespace, few colors, strong type hierarchy, flat surfaces separated by color blocks rather than shadows. Every element serves the content; nothing is decoration. One clear primary action per view.

## 2. Color roles

Projects set the actual values in their DESIGN.md / `design-system/tokens.css`. Use these roles, no more than 12 tokens in total; alpha variants are "role @ opacity", not new colors.

| Role | Light default | Dark default | Use |
|---|---|---|---|
| `bg` | #FFFFFF | #090F16 | page background |
| `surface` | #F5F5F7 | #181D24 | cards, panels, section blocks |
| `surface-raised` | #EBEBED | #242930 | modals, popovers, sticky bars |
| `text` | #1D1D1F | #F5F9FE | body and headings |
| `text-muted` | #6E6E73 | #9BA0A6 | secondary text, captions, placeholders |
| `border` | #D2D2D7 | #30353B | dividers, input borders (hairline) |
| `accent` | project brand | project brand | primary CTA, links, focus, active states |
| `on-accent` | per contrast | per contrast | text on accent (≥ 4.5:1) |
| `danger` / `success` | project | project | only when the app has errors/success states |

- Accent is used sparingly: primary actions, links, selection, focus. Never for body text or large areas.
- Overlays: scrim `bg @ 0.72` minimum behind modals so the page never shows through clearly.

## 3. Typography

Fonts: the project's Thai-capable family (e.g. IBM Plex Sans Thai, Noto Sans Thai) with the system stack as fallback: `-apple-system, BlinkMacSystemFont, "Segoe UI", "Helvetica Neue", sans-serif`. Never ship Apple's SF Pro font files. At most 2 families (+1 mono for numbers if needed).

| Role | Size (≥ 1024px) | Size (375px) | Weight | Line height (Latin / Thai) | Tracking |
|---|---|---|---|---|---|
| display | 56 | 40 | 600 | 1.07 / 1.25 | -0.28px |
| h1 | 40 | 32 | 600 | 1.1 / 1.3 | 0 |
| h2 | 28 | 24 | 600 | 1.14 / 1.35 | 0 |
| lead | 21 | 19 | 400 | 1.38 / 1.6 | 0 |
| body | 17 | 17 | 400 | 1.47 / 1.65 | 0 (Thai) |
| small | 14 | 14 | 400 | 1.43 / 1.6 | 0 |
| caption | 12 | 12 | 400–600 | 1.33 / 1.5 | 0 |

- Thai needs taller line heights than Latin (tone marks above, vowels below): use the Thai column whenever the text is Thai. Never below 1.25 for Thai headings or 1.5 for Thai body.
- Negative tracking only on Latin display sizes; Thai text keeps 0.
- Weight: 400 for text, 600 for headings and emphasis. No 300 on dark backgrounds.
- Body never below 16px on mobile (17 preferred); caption 12px only for metadata.

## 4. Spacing & layout

Spacing scale (same as layout-grid): **0 · 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64**. Apple-measured values snap: 20→16 or 24, 28→24 or 32, 36→32, 40→48, 44→48.

- Section padding-block: 48 mobile, 64 desktop. Section padding-inline: 16 mobile, 24 ≥ 768.
- Card padding: 16 mobile, 24 ≥ 768. Gap inside a group 8–12; between groups ≥ 2× that (24–32).
- Container and grid: layout-grid (12 col, gutter 24, container 540/720/960/1140/1320). Long text column max ~70ch.
- Mobile first: 375px is the design width; collapse multi-column to one column below 768.
- Full-bleed color blocks for sections; content stays inside the container and safe areas.

## 5. Shape & depth

| Token | Value | Use |
|---|---|---|
| `radius-none` | 0 | full-bleed sections, hero media |
| `radius-sm` | 8 | inputs, small buttons, chips |
| `radius-md` | 12 | cards, panels, modals |
| `radius-full` | 9999 | primary CTA (pill), icon buttons, avatars |

- Depth by color: `bg` → `surface` → `surface-raised`. Light theme may add one soft shadow for floating layers only (`0 8px 24px rgba(0,0,0,0.08)`); dark theme uses border + surface, no shadow.
- No stacked or colored shadows, no glows, no gradients on controls.

## 6. Components

- **Primary button:** pill, `accent` fill, `on-accent` text, height 44 (48 for full-width mobile CTA), padding-inline 24, font body/600. One per view.
- **Secondary button:** `surface` fill or 1px `border`, `text` color, radius 8–12, height 44.
- **Disabled:** same component at opacity 0.42 (primary stays recognizably primary). Never a different muddy grey.
- **Icon button:** circle 44×44 hit area (visual may be 36), `surface @ 0.72` fill.
- **Link:** `accent` text, no underline by default, underline on hover; inline links in body text always underlined.
- **Input:** height 44–48, radius 8, 1px `border`, `surface` or `bg` fill, label always visible above (placeholder is never the label), placeholder in `text-muted` at weight 400. Error text below the field in `danger`.
- **Card:** `surface` fill, radius 12, no border in light, 1px `border` in dark, no shadow at rest.
- **Nav bar:** height 48, `bg @ 0.8` with backdrop blur, hairline bottom border, title centered on mobile.
- **Modal / sheet:** `surface-raised`, radius 12 (bottom sheet: top corners only), scrim ≥ 0.72, close button 44px top-leading, primary action pinned at the bottom.
- **Selection states:** selected = `accent` fill or 2px `accent` border; today/current = `accent` ring or dot; unavailable = `text-muted` + strikethrough or 0.42 opacity.
- **Focus:** `2px solid accent`, 2px offset, on every interactive element. Never `outline: none` without a replacement.
- Every interactive state that exists must be designed: default, hover (pointer devices), active, focus, disabled, loading, error, empty.

## 7. Motion

Short and purposeful: 150–250ms, ease-out for entering, ease-in for leaving; opacity and transform only. Respect `prefers-reduced-motion`.

## 8. Do / Don't

**Do**
- Let content and imagery lead; keep chrome quiet.
- Use one accent color, sparingly, for what the user should do next.
- Separate sections with color blocks and whitespace, not lines and boxes.
- Keep everything on the spacing scale and the grid.
- Show the user's state clearly: selected, today, empty, loading, error.

**Don't**
- Disabled buttons in muddy grey — use the same button at 0.42 opacity.
- Page background showing through overlays — scrim ≥ 0.72.
- Placeholders styled like real values (same weight/color).
- Hints flush to a container edge without padding.
- Decorative shadows, gradients on controls, more than 2 font families.
- Centering everything; long centered paragraphs.
- Emoji as icons; icon-only buttons without a label.
- Text below 16px on mobile for body copy; Thai with Latin line heights.

## 9. Precedence

layout-grid numbers and accessibility (contrast ≥ 4.5:1, targets ≥ 44px) > project DESIGN.md (brand, theme, deliberate deviations) > this base > design skills' defaults.
