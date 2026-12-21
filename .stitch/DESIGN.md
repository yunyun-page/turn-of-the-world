---
description: "A dark editorial chronicle centered on documentary photography, built for a fixed `100dvh` viewport with zero page scroll. The shell comprises a 56px top bar, a flexible `min-h-0` main stage, and a..."
name: "TOTW — Turn of the World (Fresh Refactor)"
colors:
  ink: '#0a0a0b'
  panel: '#141416'
  raised-panel: '#1c1c1f'
  paper: '#e8e3d8'
  muted-paper: '#a8a29e'
  brand-vermilion: '#ee5a36'
  surface: '#0a0a0b'
  surface-container-low: '#141416'
  surface-container: '#141416'
  surface-container-high: '#1c1c1f'
  surface-container-highest: '#26262a'
  on-surface: '#e8e3d8'
  on-surface-variant: '#a8a29e'
  primary: '#e8e3d8'
  on-primary: '#0a0a0b'
  secondary: '#a8a29e'
  on-secondary: '#0a0a0b'
  tertiary: '#ee5a36'
  on-tertiary: '#0a0a0b'
  outline: '#5d5d62'
  outline-variant: '#27272a'
  background: '#0a0a0b'
  on-background: '#e8e3d8'
  month-sep: '#e879f9'
  cat-world: '#38bdf8'
  cat-climate: '#2dd4bf'
  cat-economy: '#34d399'
  cat-tech: '#a78bfa'
typography:
  display-lg:
    fontFamily: "Noto Serif KR"
    fontSize: 36px
    fontWeight: '700'
    lineHeight: 42px
    letterSpacing: -0.02em
  display-lg-mobile:
    fontFamily: "Noto Serif KR"
    fontSize: 20px
    fontWeight: '700'
    lineHeight: 26px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: "Noto Serif KR"
    fontSize: 15px
    fontWeight: '600'
    lineHeight: 21px
    letterSpacing: -0.02em
  body-lg:
    fontFamily: "Noto Sans KR"
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
    letterSpacing: '0'
  body-md:
    fontFamily: "Noto Sans KR"
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 21px
    letterSpacing: '0'
  body-sm:
    fontFamily: "Noto Sans KR"
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 18px
    letterSpacing: '0'
  label-md:
    fontFamily: "Noto Sans KR"
    fontSize: 13px
    fontWeight: '500'
    lineHeight: 18px
    letterSpacing: '0'
  label-sm:
    fontFamily: "Noto Sans KR"
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: '0'
  meta-sm:
    fontFamily: ui-monospace
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.02em
  meta-xs:
    fontFamily: ui-monospace
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 14px
    letterSpacing: '0'
rounded:
  card: 16px
  thumb: 12px
  control: 8px
  pill: 9999px
spacing:
  unit: 4px
  xs: 4px
  sm: 8px
  gutter: 12px
  padding: 16px
  lg: 24px
motion:
  state-change:
    duration: 150ms
    timingFunction: ease-out
---

# Design System: TOTW — Turn of the World (Fresh Refactor)

## 1. Visual Theme

A dark editorial chronicle centered on documentary photography, built for a fixed `100dvh` viewport with zero page scroll. The shell comprises a 56px top bar, a flexible `min-h-0` main stage, and an 80px bottom navigation dock. Near-black ink (`#0a0a0b`), charcoal panels (`#141416`), raised graphite hover surfaces (`#1c1c1f`), and warm ivory paper type (`#e8e3d8`) keep the photography dominant. Left-aligned `Noto Serif KR` headlines, `Pretendard` summaries, and tabular `ui-monospace` metadata create an almanac-like reading experience.

## 2. Color and Type

- **Ink (`#0a0a0b`)**: Application canvas, top bar, bottom dock, and deep scrim base.
- **Panel (`#141416`) & Raised Panel (`#1c1c1f`)**: Stage panels, mobile issue card body, and hover/active surfaces.
- **Paper (`#e8e3d8`)**: Primary headlines, active chips, and primary interactive labels.
- **Muted Paper (`#a8a29e`)**: Secondary summaries, photo captions, credits, and inactive navigation items.
- **Brand Vermilion (`#ee5a36`)**: Reserved solely for the TOTW orbit-mark sweep.
- **Semantic Accents**: Category dots (`cat-world`, `cat-climate`, `cat-economy`, `cat-tech`) and monthly chapter accents (`month-sep` `#e879f9` for September / W37) are used strictly as small semantic indicators.
- **Typography**: `Noto Serif KR` for display and story headlines, `Pretendard` for body summaries and UI controls, `ui-monospace` with `tabular-nums` for week codes, dates, story counts, and licenses.

## 3. Components and Layout

### Desktop (1440×900)
- **Top Bar (56px)**: Orbit logo, `Turn of the World` serif wordmark, year selector (`2026`), inline active week context (`W37 · 2026.09.07 – 09.13 · 가을의 시작, 새 학기와 새 회기`), category filter (`전체 카테고리`), `자동재생`, and `인덱스`.
- **7:5 Asymmetric Stage**:
  - **Lead Story (7 columns)**: Full-bleed documentary photograph inside a 16px-rounded frame with a top-right lightbox trigger and a multi-stop bottom scrim (`rgba(10,10,11,0.94)` to `transparent`) that guarantees high text contrast without obscuring the upper photograph. Includes the category/region/date/week/theme row, 2-line `display-lg` headline, 3-line summary, source link pills + `원본 사진` link, and readable photo provenance (`caption · credit · license`).
  - **Supporting Stories (5 columns)**: A single cohesive `panel` ledger (`이번 주 다른 이슈` + `03 STORIES`) with hairline dividers instead of nested bordered cards. All three stories align their 96×72px thumbnails consistently on the right so headlines form a clean left-aligned reading column, with `raised-panel` hover states.
- **Bottom Dock (80px)**: Two distinct, non-overlapping bands—a 12-month chapter strip (`1월`–`12월`) with clear hover and high-contrast active states, above a 53-week range scrubber (`W01`–`W53`) with an inline active week readout (`W37`).

### Mobile (390×884)
- **Top Bar (56px)**: Orbit logo, `Turn of the World` wordmark, year selector (`2026`), and icon-only `자동재생` and `인덱스` controls.
- **Issue Selector Row**: Circular numbered chips (`1`–`4`) with ivory active state on the left, paired with `W37 · 2026.09.07 – 09.13` in tabular monospace on the right.
- **Focused Issue Card**: Balanced ~42% upper photograph with lightbox button and ~58% lower `panel` reading block containing category/region/date, `display-lg-mobile` headline, 3-line summary, readable photo credit/license + `원본 사진` link, and wrap-friendly source pills.
- **Bottom Dock (80px)**: 12 numeric month buttons (`1`–`12`) with clear active/hover states above the 53-week scrubber and `W37` readout, free of overlapping tooltips.

## 4. Constraints for Refactoring

- Preserve the zero-page-scroll `100dvh` contract, actual week data (`2026/w37`), source links, image credits, licenses, keyboard shortcuts, autoplay, index overlay, and photo lightbox.
- Do not invent headlines, attributions, sources, links, or behavior.
- Use 4px spacing increments, 12px gutters, 16px card corners, and 8px control corners.
- Keep motion minimal (`transform`, `opacity`, `color` only) and respect `prefers-reduced-motion`.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
