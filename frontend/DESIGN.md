# Emprio · design system

The landing page sets the identity: **editorial carioca**. Warm paper, near-black ink, one orange, real photography and large, precise type. The login screen and the app speak the same language.

Source of truth: [`src/design/tokens.css`](src/design/tokens.css), imported once in `app/layout.jsx`. Each screen's local CSS only **combines** tokens. It never invents new colors, sizes or curves.

## Principles

1. **Type and space build the hierarchy.** No uppercase labels above headings, no section numbers, no boxes to separate content that a thin divider and white space already separate.
2. **One orange per screen.** `--e-brand` marks the gesture that matters: the key word in a heading, the paid DAS, the current month. It never fills a block just to decorate.
3. **Real product, real situations.** Demos use the real app UI and the real persona (Rafael, an electrician in Botafogo). No generic icons or illustrations.
4. **Motion with intent.** It appears quickly and settles slowly (`--e-ease`). Nothing bounces. Every animation has a static path under `prefers-reduced-motion`.
5. **Avoid:** rows of identical cards, decorative pills, gradients as a background, glassmorphism, emoji as an icon.

## Color

| Token | Use |
|---|---|
| `--e-paper` `#F7F5F0` | page background |
| `--e-paper-deep` | recessed bands |
| `--e-surface` `#FFF` | windows, forms, lists |
| `--e-ink` `#121110` | text, primary button, thick divider at the start of a block |
| `--e-muted` / `--e-faint` | supporting text / metadata |
| `--e-line` / `--e-line-strong` | thin dividers / field borders |
| `--e-brand` `#CB491A` · `--e-brand-ink` · `--e-brand-tint` | the orange, the orange as text on light, the highlight background |
| `--e-ok` · `--e-warn` · `--e-danger` (+ `-tint`) | status. Always with text, never color alone |
| `--e-night*` | dark sections of the landing (`.dark` and `.trust`: Statement, Month, trust/DecisionLog, Inputs, Pocket, FAQ) |

## Type

Geist (body) and Geist Mono (codes). The larger the size, the tighter the tracking.

| Token | Size | Tracking |
|---|---|---|
| `--e-t-display` | 52–120px | `--e-track-display` −0.055em |
| `--e-t-h1` / `--e-t-h2` | 40–76 / 32–56px | `--e-track-head` −0.04em |
| `--e-t-h3` / `--e-t-title` | 22–28 / 19px | `--e-track-title` −0.02em |
| `--e-t-lead` / `--e-t-body` | 17–20 / 15px | normal |
| `--e-t-small` / `--e-t-micro` | 13 / 12px | normal |

Use `.e-num` (tabular-nums) on every number.

## Space and shape

- Base-4 scale: `--e-s1` (4px) through `--e-s10` (144px).
- Page margin: `--e-pad`. Content width: `--e-max` (1240px). Vertical rhythm between sections: `--e-section`.
- Radii:
  - `--e-r-xs` 8px: small controls;
  - `--e-r-sm` 12px: fields;
  - `--e-r-md` 16px: in-chat cards;
  - `--e-r-lg` 22px: windows;
  - `--e-r-xl` 28px: photos;
  - `--e-r-pill`: buttons only.
- Shadows:
  - `--e-shadow-1`: subtle;
  - `--e-shadow-2`: popovers;
  - `--e-shadow-3`: product windows over paper.

## Components

- **`.e-button`**: primary in ink.
  - Variants: `--brand`, `--light` (on orange or dark), `--quiet` (outlined), `--ghost`, `--danger`.
  - Sizes: `--sm` 36px, default 44px, `--lg` 54px. Use `--block` for full width.
  - An arrow SVG inside slides 2px on hover.
- **`.e-input`**: 48px, label above it, ink border on focus with a soft halo.
- **`.e-window`**: the product window frame (landing, app).
- **`.e-label`**: section label, small and muted, not uppercase.
- **`.e-textlink`**: text link with a thin underline.
- **Logo**: `src/design/Logo.jsx`.

## Motion

| Token | Duration | Use |
|---|---|---|
| `--e-d1` | .15s | hover and color |
| `--e-d2` | .3s | small state changes |
| `--e-d3` | .6s | entrances |
| `--e-d4` | .9s | large photo or heading entrances |

- Curve: `--e-ease` (fast out, slow settle). Shared keyframes: `e-rise`, `e-fade`.
- Scroll motion uses CSS scroll-driven animation (`animation-timeline: view()` inside `@supports`) or `useScrollProgress` (`landing/lib/motion.js`), which writes straight to the DOM without re-rendering React.

## Landing rhythm

Sections alternate between light (paper) and dark (`--e-night*`, class `.dark`) so the scroll has a beat: hero (light), Statement (dark), ProductTour (light), Month (dark), Rio (photo), trust (dark), limit simulator (light), Inputs (dark), People (light), Pocket (dark), Pricing (light), FAQ (dark), then the orange Finale and the footer. Light sections use `--e-paper`/`--e-surface`; dark ones use `--e-night`, `--e-night-text`, `--e-night-muted`, `--e-night-line`.

## Where each thing lives

| Area | Files |
|---|---|
| Tokens and base components | `src/design/tokens.css`, `src/design/Logo.jsx` |
| Landing | `src/landing/landing.css`, `src/landing/sections/*` (`.lp` aliases the tokens locally) |
| Login, sign-up, password flows | `src/chat/login.css` (`AuthShell.jsx`) |
| Onboarding | `src/chat/onboarding.css` |
| App (`/app`) | `src/chat/chat.css`, `dashboard.css`, `records.css`, `documentos.css`, `plan.css`; shared states in `src/app/globals.css` (`.e-app`) |
