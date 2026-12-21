---
name: TOTW Nocturne Ledger (current baseline)
colors:
  surface: '#0a0a0b'
  surface-dim: '#0a0a0b'
  surface-bright: '#1c1c1f'
  surface-container-lowest: '#0a0a0b'
  surface-container-low: '#141416'
  surface-container: '#141416'
  surface-container-high: '#1c1c1f'
  surface-container-highest: '#26262a'
  on-surface: '#e8e3d8'
  on-surface-variant: '#a8a29e'
  inverse-surface: '#e8e3d8'
  inverse-on-surface: '#0a0a0b'
  outline: '#3a3a3f'
  outline-variant: '#26262a'
  surface-tint: '#e8e3d8'
  primary: '#e8e3d8'
  on-primary: '#0a0a0b'
  primary-container: '#1c1c1f'
  on-primary-container: '#e8e3d8'
  inverse-primary: '#0a0a0b'
  secondary: '#a8a29e'
  on-secondary: '#0a0a0b'
  secondary-container: '#1c1c1f'
  on-secondary-container: '#e8e3d8'
  tertiary: '#ee5a36'
  on-tertiary: '#0a0a0b'
  tertiary-container: '#3a1d14'
  on-tertiary-container: '#ffb59e'
  error: '#f87171'
  on-error: '#0a0a0b'
  error-container: '#3a1414'
  on-error-container: '#fecaca'
  background: '#0a0a0b'
  on-background: '#e8e3d8'
  surface-variant: '#1c1c1f'
typography:
  display-lg:
    fontFamily: Noto Serif KR
    fontSize: 36px
    fontWeight: '700'
    lineHeight: 40px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Noto Serif KR
    fontSize: 15px
    fontWeight: '600'
    lineHeight: 21px
    letterSpacing: -0.02em
  body-base:
    fontFamily: Pretendard
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 26px
    letterSpacing: '0'
  body-sm:
    fontFamily: Pretendard
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 19px
    letterSpacing: '0'
  label-caps:
    fontFamily: ui-monospace
    fontSize: 11px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.02em
  meta:
    fontFamily: ui-monospace
    fontSize: 10px
    fontWeight: '500'
    lineHeight: 14px
    letterSpacing: '0'
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1rem
  full: 9999px
spacing:
  unit: 4px
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  gutter: 12px
  margin-mobile: 12px
  margin-desktop: 16px
---

# Design System: TOTW — Turn of the World (Current Baseline)

## 1. Visual Theme & Atmosphere

A dark, photo-first weekly world chronicle built for a single fixed viewport with zero page scroll. The interface is a quiet near-black stage (`#0a0a0b`) with charcoal panels (`#141416` / `#1c1c1f`), warm ivory "paper" ink (`#e8e3d8`) and a serif display voice (`Noto Serif KR`) contrasted with utilitarian sans body copy (`Pretendard`) and tabular monospace metadata. A single orbit-mark logo with a vermilion sweep (`#ee5a36`) is the only brand color; monthly and category accents are applied sparingly as tiny dots, hairline rings and active indicators.

The feeling is an editorial almanac rendered as a modern reading terminal: dense with real reporting, calm around the imagery, and crisp in its typographic hierarchy. Every element lives inside a three-band shell — 56px top bar, flexible main stage, 80px timeline dock — so the composition must always read as one composed "spread", never a scrolling page.

## 2. Color Palette & Roles

### Primary Foundation
- **Near-Black Ink** `#0a0a0b` — app canvas, top bar, bottom dock, lightbox backdrop base.
- **Charcoal Panel** `#141416` — focus stage card, sub-issue cards, index cards.
- **Elevated Graphite** `#1c1c1f` — hover state for sub-issue cards, tooltip bubble.

### Accent & Interactive
- **Vermilion Orbit** `#ee5a36` — logo sweep arc; reserved brand accent.
- **Paper Ivory** `#e8e3d8` — primary active fill (active chip, active toggle) and slider thumb; text on active states is near-black ink.
- **Monthly Accent** (`#38bdf8` Jan … `#60a5fa` Dec) — slider fill/thumb ring, current week code, active index card ring, "현재 주차" label.
- **Category Accents** — world `#38bdf8`, tech `#a78bfa`, economy `#34d399`, climate `#2dd4bf`, culture `#e879f9`, sports `#fbbf24` (dots and badges only).

### Typography & Text Hierarchy
- **Paper** `#e8e3d8` — headlines, primary labels.
- **Paper Dim** `#a8a29e` — summaries, metadata, secondary labels.
- **White alpha** — on-photo overlays: badges `bg-black/45` + `text-white`, caption `text-white/60`, body on photo `text-white/80`.

### Functional States
- Active toggle/button: paper fill, ink text. Inactive: `white/5` fill, `white/10` ring. Focus rings: `white/30`. Disabled: 30% opacity. Error/alert: `#f87171` (category family only).

## 3. Typography Rules

### Hierarchy & Weights
- **Focus headline** — `Noto Serif KR` 700, 20px mobile / 36px desktop, tight tracking `-0.02em`, `line-clamp-2`, ivory on photo.
- **Sub-issue headline** — `Noto Serif KR` 600, 15px, `line-clamp-2`.
- **Body summary** — `Pretendard` 400, 14px mobile / 16px desktop, relaxed leading.
- **Metadata / chips** — 11px semibold; dates and week codes in monospace with tabular numerals.
- **Micro captions** — 10px–12px, truncated to one line (photo caption · credit · license).

### Spacing Principles
- 4px base grid, 12px gutters between stage panels, 16px inner padding on cards (24px on the desktop focus text block).
- Generous negative space around imagery; never pad text blocks so tightly that three-line summaries collapse.

## 4. Component Stylings

### Buttons
- **Top bar controls**: rounded-lg (8px), `white/5` fill, `white/10` ring, 14px medium label with 16px Lucide icon; pressed state inverts to paper/ink. Active press scale 0.96.
- **Mobile issue chips**: 32px circular buttons, monospace bold index; active = paper/ink.
- **Source links**: pill chips `white/10`, 11px medium, external-link icon.

### Cards & Containers
- **Focus stage**: `rounded-2xl` (16px), photo full-bleed on desktop with multi-stop bottom gradient to near-black for text legibility; on mobile photo is top ~52% and text card bottom ~48%.
- **Sub-issue cards**: `rounded-2xl`, 112px thumbnail with `rounded-xl`, 4-line text block, hairline `white/10` ring, hover lift 1px.
- **Index overlay cards**: `rounded-xl`, week code + date range + 2-line headline, active 2px monthly-accent ring.

### Navigation
- **Top bar** 56px: logo + serif wordmark, year select, category select (md+), autoplay toggle, index toggle.
- **Timeline dock** 80px: slim 4px scrubber rail with 18px paper thumb ringed by the monthly accent, W01/W53 end labels, hover preview tooltip with week code, date range and lead headline; current week code in accent color at right.

### Inputs & Forms
- Native selects styled as pill-ish rounded-lg with `white/5` fill, custom chevron, focused ring `white/30`.
- Range input: custom track/thumb via `.totw-range`, accent CSS variables `--accent` / `--fill`.

### Domain-Specific Components
- **Category badge**: blurred dark pill with 6px category dot + label.
- **Meta badge**: same pill with region, ISO date, week code.
- **Fallback image card**: category gradient with oversized serif week code watermark.

## 5. Layout Principles

### Grid & Structure
- Fixed `100dvh` root; header 56px / main flexible / dock 80px. Main uses 12-column grid on `lg+`: 7 columns focus stage, 5 columns sub-issues stack (up to 3 visible, paginated beyond).
- Mobile: issue chips row + one focus card (photo 52% / text 48%), swipe left/right for weeks.

### Whitespace Strategy
- 12px outer padding and gaps on desktop (16px horizontal in bars), 12px on mobile.
- Cards always fill available height; internal spacing is compressed before anything is allowed to scroll.

### Alignment & Visual Balance
- Left-aligned editorial text anchored to bottom-left of the focus photo; metadata chips first, headline second, summary third, sources pinned to bottom.
- Right column stacks equal-height cards.

### Responsive Behavior & Touch
- `lg` (1024px) is the desktop split breakpoint; below it the right column collapses and mobile chip navigation appears. Touch targets ≥32px; swipe threshold 50px; hover effects gated behind fine pointers; reduced-motion respected.

## 6. Design System Notes for Stitch Generation

### Language to Use
"Photo-first weekly world chronicle", "editorial almanac terminal", "fixed 100dvh spread, zero page scroll", "near-black stage with ivory serif headlines", "full-bleed hero photograph with bottom scrim", "quiet tabular metadata".

### Color References
Use the YAML `colors` tokens by role; keep the photography as the color source and let accents appear only as dots, rings and slider fills.

### Component Prompts
- "Desktop 1440×900 fixed-viewport weekly chronicle: 56px top bar with globe monogram, serif wordmark, year selector, category filter, autoplay and index toggles; 7-column full-bleed focus photo card with bottom-left ivory serif headline and source chips; 5-column right stack of three sub-issue cards; 80px bottom week scrubber with tooltip preview."
- "Mobile 390×844 weekly chronicle: compact top bar, four circular issue chips, single photo-top/text-bottom focus card with badges, 2-line serif headline, 3-line summary, source chips, and bottom scrubber."

### Incremental Iteration
Keep the zero-scroll contract, real copy and credit lines intact; improve hierarchy, spacing rhythm, legibility scrims and component polish rather than adding new chrome.
