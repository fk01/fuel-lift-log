---
version: alpha
name: Apple
description: |
  Apple's design language emphasizes clean minimalism, premium functionality,
  and human-centered clarity. The visual identity combines refined typography,
  expansive whitespace, and bold color blocking to create an elegant yet
  approachable interface. Product photography dominates; typography breathes;
  interactive elements remain sharp and direct. The system avoids decorative
  shadow depth in favor of flat, color-driven composition. Each interface
  element exists in service of content, not ornamentation.
source:
  url: "https://www.apple.com/th/"
  pagesAnalyzed: 1
  extractedAt: 2026-12-11
  tokensMeasured: true
colors:
  primary: "#0071E3"
  accent: "#822704"
  canvas: "#FFFFFF"
  surface: "#F5F5F7"
  on-primary: "#000000"
  ink: "#000000"
  body: "#1D1D1F"
  muted: "#F5F5F7"
  accent-1: "#0066CC"
  accent-2: "#2997FF"
  neutral-1: "#333336"
  neutral-2: "#6E6E73"
  neutral-3: "#424245"
  neutral-4: "#D2D2D7"
typography:
  display-lg:
    fontFamily: "SF Pro TH"
    fontSize: 56px
    fontWeight: 600
    lineHeight: 1.07
    letterSpacing: -0.28px
  display-md:
    fontFamily: "SF Pro TH"
    fontSize: 40px
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: 0px
  display-md-tight:
    fontFamily: "SF Pro TH"
    fontSize: 40px
    fontWeight: 600
    lineHeight: 1.07
    letterSpacing: 0px
  heading:
    fontFamily: "SF Pro TH"
    fontSize: 28px
    fontWeight: 400
    lineHeight: 1.14
    letterSpacing: 0.2px
  body-xl:
    fontFamily: "SF Pro TH"
    fontSize: 21px
    fontWeight: 400
    lineHeight: 1.38
    letterSpacing: 0.23px
  body-xl-strong:
    fontFamily: "SF Pro TH"
    fontSize: 21px
    fontWeight: 700
    lineHeight: 1.38
    letterSpacing: 0.23px
  body-lg:
    fontFamily: "SF Pro TH"
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.18
    letterSpacing: -0.37px
  body-md:
    fontFamily: "SF Pro TH"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.29
    letterSpacing: -0.22px
  body-md-loose:
    fontFamily: "SF Pro TH"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.36
    letterSpacing: 0px
  body-sm:
    fontFamily: "SF Pro TH"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.33
    letterSpacing: 0px
  button-md:
    fontFamily: "SF Pro Text"
    fontSize: 17px
    fontWeight: 400
    lineHeight: 2.41
    letterSpacing: 0px
  button-md-tight:
    fontFamily: "SF Pro Text"
    fontSize: 17px
    fontWeight: 400
    lineHeight: 2.12
    letterSpacing: 0px
  button-sm:
    fontFamily: "SF Pro Text"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.29
    letterSpacing: -0.22px
  caption-xs:
    fontFamily: "SF Pro Text"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.33
    letterSpacing: -0.12px
  caption-xs-strong:
    fontFamily: "SF Pro TH"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.33
    letterSpacing: 0px
rounded:
  none: 0px
  xs: 8px
  sm: 11px
  full: 9999px
spacing:
  xxs: 4px
  xs: 12px
  sm: 16px
  md: 20px
  lg: 24px
  xl: 28px
  xxl: 32px
  xxxl: 36px
  section: 40px
  band: 44px
elevationStrategy: color-blocking
themes:
  derived: dark   # the other theme is the site's measured palette
  light:
    bg: "#FFFFFF"
    surface: "#F5F5F7"
    surfaceRaised: "#EBEBED"
    text: "#000000"
    textMuted: "#1D1D1F"
    border: "#E0E0E0"
    accent: "#0071E3"
    accentFg: "#FFFFFF"
    focusRing: "#0071E3"
    elevation: shadow
  dark:
    bg: "#090F16"
    surface: "#181D24"
    surfaceRaised: "#242930"
    text: "#F5F9FE"
    textMuted: "#9BA0A6"
    border: "#30353B"
    accent: "#007BF7"
    accentFg: "#000000"
    focusRing: "#0071E3"
    elevation: "border+surface"
components:
  button-filled:
    typography: "{typography.button-md}"
    textColor: "rgba(0, 0, 0, 0.8)"
    border: "3px solid rgba(0, 0, 0, 0.04)"
    height: 42px
    padding: "0px 14px 0px 14px"
    rounded: "{rounded.sm}"
    backgroundColor: "rgb(250, 250, 252)"
  button-primary:
    typography: "{typography.body-lg}"
    textColor: "{colors.canvas}"
    height: 20px
    padding: "11px 21px 11px 21px"
    rounded: 980px
    backgroundColor: "{colors.primary}"
  button-filled-sm:
    typography: "{typography.button-sm}"
    textColor: "{colors.canvas}"
    height: 36px
    padding: "8px 15px 8px 15px"
    rounded: "{rounded.xs}"
    backgroundColor: "{colors.body}"
  button-icon:
    textColor: "{colors.body}"
    height: 36px
    fontSize: 17px
    fontFamily: "SF Pro TH"
    fontWeight: 400
    lineHeight: 1.35
    rounded: "50%"
    backgroundColor: "rgba(66, 66, 69, 0.72)"
  button-primary-sm:
    typography: "{typography.body-md}"
    textColor: "{colors.canvas}"
    height: 18px
    padding: "8px 15px 8px 15px"
    rounded: 980px
    backgroundColor: "{colors.primary}"
  button-icon-sm:
    textColor: "rgba(0, 0, 0, 0.48)"
    height: 24px
    fontSize: 17px
    fontFamily: "SF Pro TH"
    fontWeight: 400
    lineHeight: 1.35
    rounded: "50%"
    backgroundColor: "rgba(210, 210, 215, 0.64)"
  navigation:
    textColor: "{colors.body}"
    height: 44px
    fontSize: 17px
    fontFamily: "SF Pro TH"
    fontWeight: 400
    lineHeight: 1.35
    backgroundColor: "rgba(245, 245, 247, 0.8)"
  footer:
    typography: "{typography.body-sm}"
    textColor: "rgba(0, 0, 0, 0.56)"
    backgroundColor: "{colors.surface}"
  link:
    textColor: "{colors.accent-2}"
    fontSize: 17px
    fontFamily: "SF Pro TH"
    fontWeight: 400
    lineHeight: 1.35
    backgroundColor: "{colors.on-primary}"
  link-lg:
    textColor: "{colors.accent-1}"
    fontSize: 17px
    fontFamily: "SF Pro TH"
    fontWeight: 400
    lineHeight: 1.35
states:
  button-focus-visible:
    target: button
    state: focus-visible
    opacity: 1
  link-hover:
    target: link
    state: hover
    textDecoration: none
  link-focus:
    target: link
    state: focus
    outline: none
  nav-hover:
    target: nav
    state: hover
    opacity: 1
  button-hover:
    target: button
    state: hover
    opacity: 1
  button-active:
    target: button
    state: active
    outline: none
  other-hover:
    target: other
    state: hover
    textColor: "{colors.ink}"
  other-focus-visible:
    target: other
    state: focus-visible
    outline: none
  link-focus-visible:
    target: link
    state: focus-visible
    outline: none
  other-focus:
    target: other
    state: focus
    outline: none
  link-disabled:
    target: link
    state: disabled
    textDecoration: none
  card-hover:
    target: card
    state: hover
    textDecoration: none
  other-active:
    target: other
    state: active
    outline: none
breakpoints:
  - width: 375
    containerWidth: 343
    gridColumns: 3
    navLinksVisible: 13
    menuToggleVisible: true
    headingPx: 32
    bodyPx: 17
    sectionPaddingX: 0
  - width: 768
    containerWidth: 736
    gridColumns: 3
    navLinksVisible: 3
    menuToggleVisible: true
    headingPx: 48
    bodyPx: 17
    sectionPaddingX: 12
  - width: 1024
    containerWidth: 980
    gridColumns: 3
    navLinksVisible: 60
    menuToggleVisible: true
    headingPx: 48
    bodyPx: 17
    sectionPaddingX: 12
  - width: 1280
    containerWidth: 980
    gridColumns: 3
    navLinksVisible: 60
    menuToggleVisible: true
    headingPx: 56
    bodyPx: 17
    sectionPaddingX: 12
  - width: 1440
    containerWidth: 980
    gridColumns: 3
    navLinksVisible: 60
    menuToggleVisible: true
    headingPx: 56
    bodyPx: 17
    sectionPaddingX: 12
coverage:
  statesFound: 61
  gradientsFound: 0
  rolesUnassigned: 6
  archetypesUnnamed: 0
  archetypesDetected: 0
  responsiveMeasured: true
  stylesheetsBlocked: false
  semanticRampDeclared: false
---

# Design System Inspired by Apple

## 1. Visual Theme & Atmosphere

Apple's design language emphasizes clean minimalism, premium functionality, and human-centered clarity. The visual identity combines refined typography, expansive whitespace, and bold color blocking to create an elegant yet approachable interface. Product photography dominates; typography breathes; interactive elements remain sharp and direct. The system avoids decorative shadow depth in favor of flat, color-driven composition. Each interface element exists in service of content, not ornamentation.

**Key Characteristics**

- Minimal, high-contrast layouts with generous whitespace
- Sharp corners and pill-shaped buttons create visual tension
- Color blocking (solid surfaces) rather than shadows for depth
- Premium monospace and humanist sans-serif typography
- Bright primary blue accent reserved for critical CTAs
- Product-centric, photography-led hero sections
- Touch-friendly, deliberate interactive targets
- Neutral backgrounds with occasional warm accent bands

## 2. Color Palette & Roles

### Primary
- **Brand Primary** (`{colors.primary}` — `#0071E3`): Primary call-to-action fill, active states, focus indicators, brand accent in hero sections

### Accent Colors
- **Secondary Accent** (`{colors.accent}` — `#822704`): Warm brown tone used for hero band backgrounds, secondary content zones
- **Decorative Accent 1** (`{colors.accent-1}` — `#0066CC`): Decorative blue; no assigned role
- **Decorative Accent 2** (`{colors.accent-2}` — `#2997FF`): Decorative light blue; no assigned role

### Interactive
- **Link Default** (`{colors.accent-2}` — `#2997FF`): Link text color (measured on page links)

### Neutral Scale
- **Canvas** (`{colors.canvas}` — `#FFFFFF`): Default page background, primary surface
- **Surface / Muted** (`{colors.surface}` — `#F5F5F7`): Card backgrounds, panel surfaces, caption text, secondary UI zones
- **Ink / On Primary** (`{colors.on-primary}` — `#000000`): Headings, primary text on brand surfaces, label color
- **Body Text** (`{colors.body}` — `#1D1D1F`): Body copy, general text content
- **Neutral Medium** (`{colors.neutral-1}` — `#333336`): Mid-tone neutral
- **Neutral Muted** (`{colors.neutral-2}` — `#6E6E73`): Subdued text, secondary labels
- **Neutral Dark** (`{colors.neutral-3}` — `#424245`): Deep neutral for contrast
- **Neutral Light** (`{colors.neutral-4}` — `#D2D2D7`): Light dividers, subtle borders

### Surface & Borders
- **Canvas** (`{colors.canvas}` — `#FFFFFF`): Primary background
- **Surface** (`{colors.surface}` — `#F5F5F7`): Secondary background for cards, sections, muted panels

## 3. Typography Rules

### Font Family

**Primary:** SF Pro TH
- Fallback stack: `-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Helvetica Neue', sans-serif`
- Used for headlines, body, buttons on Thai and CJK contexts

**Secondary:** SF Pro Text
- Fallback stack: `-apple-system, BlinkMacSystemFont, 'Segoe UI', 'Helvetica Neue', sans-serif`
- Used for button labels, captions, interface text

### Hierarchy

| Role | Font | Size | Weight | Line Height | Letter Spacing | Notes |
|---|---|---|---|---|---|---|
| Display Large | SF Pro TH | 56px | 600 | 1.07 | -0.28px | Hero headings, h2; tight leading with negative tracking |
| Display Medium | SF Pro TH | 40px | 600 | 1.1 | 0px | Section headings, h3 |
| Display Medium Tight | SF Pro TH | 40px | 600 | 1.07 | 0px | Display-weight variant with tighter leading |
| Heading | SF Pro TH | 28px | 400 | 1.14 | 0.2px | Subsection heads |
| Body XL | SF Pro TH | 21px | 400 | 1.38 | 0.23px | Large body text, marketing copy |
| Body XL Strong | SF Pro TH | 21px | 700 | 1.38 | 0.23px | Emphasized large body text |
| Body Large | SF Pro TH | 17px | 400 | 1.18 | -0.37px | Standard body, navigation text |
| Body Medium | SF Pro TH | 14px | 400 | 1.29 | -0.22px | Smaller body text |
| Body Medium Loose | SF Pro TH | 14px | 400 | 1.36 | 0px | Body with relaxed line spacing |
| Body Small | SF Pro TH | 12px | 400 | 1.33 | 0px | Link text, fine print |
| Caption XS | SF Pro TH | 12px | 400 | 1.33 | -0.12px | Captions, metadata |
| Caption XS Strong | SF Pro TH | 12px | 600 | 1.33 | 0px | Emphasized caption |
| Button Medium | SF Pro Text | 17px | 400 | 2.41 | 0px | Standard button label |
| Button Medium Tight | SF Pro Text | 17px | 400 | 2.12 | 0px | Button label with compressed line height |
| Button Small | SF Pro Text | 14px | 400 | 1.29 | -0.22px | Compact button, secondary action |

### Principles

- **Negative tracking on display sizes** (`{typography.display-lg}` -0.28px) tightens large headlines for visual impact
- **Generous line heights** (1.3–1.4 on body) ensure comfortable reading at multiple sizes
- **Weight hierarchy:** 400 (regular) for body/buttons; 600 (semibold) for headlines only
- **Letter spacing on body** is slightly negative or zero, creating tight, premium typographic color
- **Button text uses SF Pro Text** with elevated line height for button padding compatibility

## 4. Component Stylings

### Buttons

#### Primary Button (Pill-shaped CTA)
- **Background:** `{colors.primary}` (`#0071E3`)
- **Text color:** `#FFFFFF`
- **Padding:** `11px 21px`
- **Font:** `{typography.button-md}` (SF Pro TH, 17px, 400, line-height 2.41)
- **Border radius:** `{rounded.full}` (9999px)
- **Border:** `1px solid transparent`
- **Box shadow:** none
- **Width:** auto (content-driven)
- **Height:** 20px
- **Hover state:** Color applied via `var(--sk-button-color-hover, var(--sk-button-color))`
- **Active state:** Color applied via `var(--sk-button-color-active, var(--sk-button-color))`
- **Focus visible:** `2px solid var(--sk-focus-color, #0071E3)` outline
- **Disabled:** `opacity: var(--sk-button-disabled-opacity)` (0.42–0.5 typical)

#### Filled Button (Secondary, rounded corners)
- **Background:** `#FAFAFC`
- **Text color:** `rgba(0, 0, 0, 0.8)` — `#000000` at ~80% opacity
- **Padding:** `0px 14px`
- **Font:** SF Pro Text, 17px, 400, line-height 41px
- **Border radius:** `{rounded.sm}` (11px)
- **Border:** `3px solid rgba(0, 0, 0, 0.04)` — hairline, nearly invisible
- **Box shadow:** none
- **Width:** 349px
- **Height:** 42px
- **Hover state:** Applied via CSS variables

#### Filled Small Button
- **Background:** `#1D1D1F`
- **Text color:** `#FFFFFF`
- **Padding:** `8px 15px`
- **Font:** SF Pro Text, 14px, 400
- **Border radius:** `{rounded.xs}` (8px)
- **Height:** 36px
- **Border:** `1px solid transparent`

#### Primary Small Button (Pill CTA)
- **Background:** `{colors.primary}` (`#0071E3`)
- **Text color:** `#FFFFFF`
- **Padding:** `8px 15px`
- **Font:** SF Pro TH, 14px, 400
- **Border radius:** `{rounded.full}` (9999px)
- **Height:** 18px

#### Icon Button
- **Background:** `rgba(66, 66, 69, 0.72)`
- **Text color:** `#1D1D1F`
- **Width:** 36px
- **Height:** 36px
- **Padding:** 0
- **Border radius:** `50%`
- **Font:** SF Pro TH, 17px, 400
- **Border:** none

#### Icon Button Small
- **Background:** `rgba(210, 210, 215, 0.64)`
- **Text color:** `rgba(0, 0, 0, 0.48)`
- **Width:** 24px
- **Height:** 24px
- **Padding:** 0
- **Border radius:** `50%`
- **Border:** none

### Cards & Containers

#### Card
- **Background:** `{colors.canvas}` or `{colors.surface}`
- **Border radius:** `{rounded.none}` (0px) — sharp corners
- **Border:** none
- **Box shadow:** none
- **Hover state:** `text-decoration: none` (no visual lift)

### Inputs & Forms

#### Input with Focus
- **Focus visible outline:** `2px solid var(--sk-focus-color, #0071E3)`
- **Background:** `{colors.canvas}`
- **Border:** As defined per input variant

### Navigation

#### Navigation Bar (Header)
- **Background:** `rgba(245, 245, 247, 0.8)` — `{colors.surface}` at 80% opacity
- **Height:** 44px
- **Text color:** `#1D1D1F`
- **Font:** SF Pro TH, 17px, 400
- **Border radius:** `{rounded.none}` (0px)
- **Border:** none
- **Box shadow:** none
- **Link hover state:** `color: var(--r-globalnav-color-hover)`
- **Link focus visible:** `2px solid var(--sk-focus-color, #0071E3)`

### Links

#### Default Link
- **Text color:** `#2997FF` (measured link color)
- **Font:** SF Pro TH, 17px, 400
- **Text decoration:** none by default
- **Hover state:** `color: var(--r-globalnav-search-list-item-hover-color)`, `text-decoration: underline`
- **Focus visible:** `2px solid var(--sk-focus-color, #0071E3)`
- **Disabled state:** `opacity: 0.42`

#### Link Large (Secondary)
- **Text color:** `#0066CC`
- **Font:** SF Pro TH, 17px, 400
- **Hover state:** `text-decoration: underline`

### Footer

#### Footer Section
- **Background:** `{colors.surface}` (`#F5F5F7`)
- **Text color:** `rgba(0, 0, 0, 0.56)` — neutral muted
- **Font:** SF Pro TH, 12px, 400, line-height 1.0 (16px visual)
- **Border radius:** `{rounded.none}` (0px)
- **Height:** 882px (full footer measured)
- **Box shadow:** none

## 5. Layout Principles

### Spacing System

Base unit: `{spacing.xxs}` = 4px. All spacing values scale in multiples:

- `{spacing.xxs}` = 4px — micro-adjustments, tight spacing
- `{spacing.xs}` = 12px — small gutters, button padding
- `{spacing.sm}` = 16px — standard padding, card margins
- `{spacing.md}` = 20px — section padding, medium gaps
- `{spacing.lg}` = 24px — section margins, rhythm
- `{spacing.xl}` = 28px — large section breaks
- `{spacing.xxl}` = 32px — major section separation
- `{spacing.xxxl}` = 36px — prominent spacing
- `{spacing.section}` = 40px — full section padding
- `{spacing.band}` = 44px — hero band and full-bleed section padding

**Usage context:**
- Button padding: `{spacing.xs}` horizontal, `{spacing.xxs}` vertical
- Card padding: `{spacing.md}` to `{spacing.lg}`
- Section padding-y: `{spacing.section}` to `{spacing.band}`
- Section padding-x (mobile): 0 to `{spacing.sm}`
- Section padding-x (desktop): `{spacing.sm}` to `{spacing.md}`

### Grid & Container

- **Max container width:** 980px (measured at 1024px+ viewports)
- **Column strategy:** 3-column flexible grid (measured at all breakpoints)
- **Mobile column width:** 343px (at 375px viewport, with 0px section padding)
- **Tablet column width:** 736px (at 768px viewport, with `{spacing.xs}` section padding)
- **Desktop column width:** 980px (at 1024px+ viewports, with `{spacing.sm}` section padding)
- **Section pattern:** Full-bleed hero with central content column; color-blocked sections (yellow, brown, coral) occupy 100% width

### Whitespace Philosophy

Space is hierarchical and generous. Hero sections use large image + minimal text. Marketing blocks separate by color, not by borders or shadows. Buttons and inputs enjoy breathing room. No dense information layouts; each section is discrete, scannable, and photo-first.

### Border Radius Scale

- `{rounded.none}` = 0px — cards, buttons, overlays, images; sharp, premium aesthetic
- `{rounded.xs}` = 8px — compact inputs, secondary buttons
- `{rounded.sm}` = 11px — primary filled buttons, medium-radius interactions
- `{rounded.full}` = 9999px — pill-shaped CTAs, icon circles (true circles or high aspect ratios)

**Component assignments:**
- Card: `{rounded.none}`
- Image: `{rounded.none}`
- Button (primary): `{rounded.full}`
- Button (filled secondary): `{rounded.sm}`
- Button (filled small): `{rounded.xs}`
- Icon button: `50%` (true circle)
- Input: varies; not fully measured
- Overlay: `{rounded.none}`

## 6. Depth & Elevation

| Level | Treatment | Use |
|---|---|---|
| Flat | No shadow | Cards, buttons, body backgrounds, default state |
| Subtle Overlay | `rgba(0, 0, 0, 0.88)` or `rgba(255, 255, 255, 0.92)` background | Hover overlays on dark/light backgrounds |
| Modal | z-index 9998–9999 | Full-screen overlays, dropdowns, modals |
| Toast | z-index 10000 | Notifications, top-layer alerts |

**Depth Philosophy:**
Apple's extracted system uses **color-blocking rather than shadow depth**. Surfaces are distinguished by background color (white, light gray, brown, yellow, coral), not by shadow gradients. Hover states occasionally apply semi-transparent overlays (`rgba(0, 0, 0, 0.88)` on light; `rgba(255, 255, 255, 0.92)` on dark). No multi-layer box-shadow ladder exists; elevation is semantic via z-index stacking only.

### Opacity Levels

- **36%** (0.36) — standard partial transparency for subtle surfaces
- **80%** (0.80) — high opacity for semi-transparent bar backgrounds (e.g., navigation)

### Z-index / Layering

- **Base layers:** z-index 1–4 (default stacking: content, dropdowns, sticky nav, overlays)
- **Modal:** z-index 9998–9999 (full-screen, highest user-facing layer before toast)
- **Toast / Notification:** z-index 10000 (always topmost)

## 7. Do's and Don'ts

### Do

- Use `{colors.primary}` (`#0071E3`) for all primary CTAs, focus states, and brand moments
- Maintain sharp corners (`{rounded.none}`) on cards and images for premium minimalism
- Employ pill-shaped buttons (`{rounded.full}`) for primary actions, contrasting with secondary rectangular options
- Apply `{typography.display-lg}` (56px, weight 600, -0.28px tracking) for hero headings to command attention
- Separate sections with solid background color blocks (yellow, brown, coral) rather than borders or shadows
- Use generous `{spacing.section}` and `{spacing.band}` for full-bleed sections
- Reserve SF Pro TH for headlines and Thai-specific content; SF Pro Text for button labels and interface text
- Stack navigation at top with semi-transparent `{colors.surface}` background and 44px height
- Apply `2px solid #0071E3` focus outlines for keyboard navigation
- Respect 36% and 80% opacity presets for overlay and translucency effects

### Don't

- Do not use drop shadows for depth; color-block instead
- Do not round button corners below `{rounded.sm}` (11px) unless creating icon buttons (`50%`)
- Do not apply color to body text; use `{colors.body}` (`#1D1D1F`) or higher-contrast ink
- Do not forget negative letter-spacing on display type; it is a defining brand trait
- Do not invent semantic color roles (success, error, warning) — the site declares none
- Do not use decorative accent colors (`{colors.accent-1}`, `{colors.accent-2}`) for functional UI; they are ornamental only
- Do not hover-state text without also applying underline or color change
- Do not place interactive elements without a visible focus indicator
- Do not set line heights below 1.07 on headlines or below 1.18 on body
- Do not use shadows to create visual lift; rely on color contrast and layout instead

## 8. Responsive Behavior

### Breakpoints

| Viewport | Content Width | Grid Cols | Nav Links Visible | Menu Toggle | Largest Heading | Body Font | Section Padding X |
|---|---|---|---|---|---|---|---|
| 375px | 343px | 3 | 13 | yes | 32px (`{typography.display-md}` → 40px at 768px+) | 17px | 0px |
| 768px | 736px | 3 | 3 | yes | 48px (`{typography.display-md}` measured) | 17px | `{spacing.xs}` (12px) |
| 1024px | 980px | 3 | 60 | yes | 48px | 17px | `{spacing.sm}` (16px) |
| 1280px | 980px | 3 | 60 | yes | 56px (`{typography.display-lg}`) | 17px | `{spacing.sm}` (16px) |
| 1440px | 980px | 3 | 60 | yes | 56px | 17px | `{spacing.sm}` (16px) |

**Key inflection points:**
- **Mobile (375px):** Full-bleed sections, 0px section padding, single hero column, all nav menu collapsed
- **Tablet (768px):** Sections gain `{spacing.xs}` horizontal padding; nav shows first few links; heading scale increases to 48px
- **Desktop (1024px+):** Max container 980px, full navigation visible (60 links), section padding `{spacing.sm}`, heading scale escalates to 56px at 1280px+

### Touch Targets

- **Minimum tap area:** 44px (button heights)
- **Icon buttons:** 36px (standard), 24px (compact secondary)
- **Link hit area:** Implicit from button/button-like standards; ensure text has sufficient line-height for thumb accuracy

### Collapsing Strategy

- **Hero imagery:** Maintains aspect ratio at all sizes; text overlaid scales via typography breakpoints
- **Multi-column sections:** 3-column grids collapse to single-column on mobile; content order preserved
- **Navigation:** All links visible on desktop (60+ items). On tablet (768px), subset shown with hamburger fallback. Mobile shows toggle only.
- **Section padding:** Shrinks from `{spacing.sm}` on desktop to 0 on mobile, keeping content full-bleed for maximum visual impact
- **Button width:** Hero CTAs expand full-width on mobile (349px → ~100%); secondary buttons remain fixed width or flex

## 9. Agent Prompt Guide

### Quick Color Reference

- **Primary CTA:** Brand Primary (`{colors.primary}` — `#0071E3`)
- **Background (page):** Canvas (`{colors.canvas}` — `#FFFFFF`)
- **Background (secondary):** Surface (`{colors.surface}` — `#F5F5F7`)
- **Heading text:** Ink (`{colors.on-primary}` — `#000000`)
- **Body text:** Body (`{colors.body}` — `#1D1D1F`)
- **Link text:** Accent 2 (`{colors.accent-2}` — `#2997FF`)
- **Secondary accent (hero):** Accent (`{colors.accent}` — `#822704`)
- **Focus outline:** `#0071E3` (same as primary)

### Iteration Guide

1. **Start with color blocking.** Hero sections, navigation, and footer use solid background colors (`#FFFFFF`, `#F5F5F7`, `#822704`, `#FCD34D`, `#FF6B35`), not gradients or shadows.
2. **Typography drives hierarchy.** Use `{typography.display-lg}` (56px, 600 weight, -0.28px tracking) for hero; `{typography.body-lg}` (17px) for standard body. Never invent font sizes.
3. **Buttons are either pill or sharp.** Primary CTAs use `{rounded.full}` with `#0071E3` fill. Secondary buttons use `{rounded.sm}` (11px) or `{rounded.xs}` (8px) with neutral fills.
4. **Spacing rhythms from the base 4px scale.** Buttons pad `{spacing.xs}` horizontal; sections pad `{spacing.section}` or `{spacing.band}`. Mobile drops section padding to 0.
5. **Focus outlines are always `2px solid #0071E3`.** No exceptions; keyboard navigation must be obvious.
6. **Opacity presets are 36% and 80% only.** Use these for translucent overlays; do not invent intermediate values.
7. **Z-index tiers:** 1–4 for stacking, 9998–9999 for modals, 10000 for toasts. Modals never layer mid-content.
8. **Responsive breakpoints hinge on 768px and 1024px.** Below 768px: mobile layout (0px section padding, full-width content). Between 768–1024px: tablet (12px section padding, partial nav). Above 1024px: desktop (16px section padding, full nav, max 980px container).
9. **No semantic colors exist.** The site does not declare error/success/warning states; do not add them.
10. **Hover states use color variables or color + underline, never shadows.** Buttons apply `var(--sk-button-color-hover)` on hover; links add `text-decoration: underline`.

## 10. Known Gaps

- **No semantic color ramp:** The site declares no error, success, warning, or info states. No color roles for these statuses were extracted.
- **Interaction states partially documented:** Focus, hover, active, and disabled pseudo-classes are recorded in the extraction, but their exact visual appearance (e.g., specific background colors for button active states) relies on CSS variable resolution (`var(--sk-button-color-hover)`, `var(--sk-button-color-active)`) which is not fully visible in static inspection. Implementation must reference Apple's runtime theme engine.
- **Gradients and decorative meshes:** No gradient fills or mesh overlays were measured; the system appears to use flat color only.
- **Shadows:** The elevation strategy is color-blocking, not shadow depth. No multi-layer box-shadow values were detected; only flat or translucent overlay effects.
- **Animation and motion:** No keyframe timing, easing, or transition durations were extracted. The design system addresses layout and color; motion design is out of scope.
- **Dark mode / theme switching:** One extracted theme (light) was measured. A dark mode may exist but was not captured.
- **Unassigned color roles:** Four colors (`{colors.accent-1}`, `{colors.accent-2}`, and two neutrals) have no functional role in the UI and are described as decorative. Their specific use cases remain unknown.
- **Form input styling:** Input focus states and disabled variants are referenced via CSS variables. Exact padding, font sizes, and border styles for text inputs were not fully measured.
- **Print and exported asset specifications:** No print colors, dpi, or export formats were included in the extraction.
- **Surfaces behind authentication:** Only the public landing/product pages were sampled. Admin panels, account settings, or gated content were not visited.
- **Full component library:** Only buttons, navigation, links, cards, and footer were measured. Modals, popovers, tooltips, dropdowns, tabs, and other interactive widgets may exist but were not inspected in detail.