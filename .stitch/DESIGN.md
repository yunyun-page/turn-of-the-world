# TOTW — Turn of the World: Nocturne Ledger

## Direction

Use the new Stitch desktop and mobile redesign as the visual reference for a
photo-first weekly world-news chronicle. The app remains a fixed `100dvh`
editorial spread: preserve the existing real headlines, summaries, sources,
image credits, licenses, keyboard navigation, and no-page-scroll behavior.

## Tokens

| Role | Value |
| --- | --- |
| Ink | `#0a0a0b` |
| Panel | `#141416` |
| Raised panel | `#1c1c1f` |
| Paper | `#e8e3d8` |
| Muted paper | `#a8a29e` |
| Vermilion brand mark | `#ee5a36` |

- Display: Noto Serif KR; body: Pretendard; metadata: tabular monospace.
- Use the month accent from `months.json` for the selected month, week code,
  and timeline indicator. Use category colors only for semantic dots.
- Use a 4px spacing base, 12px layout gutters, and 16px card corners.

## Layout

- Header: compact 56px masthead with logo, wordmark, year, and playback/index
  controls. The category filter is available from medium desktop widths.
- Desktop (`lg+`): asymmetric 7:5 split. The lead issue is a full-bleed photo
  stage with a multi-stop bottom scrim; supporting issues form a compact,
  alternating image-and-copy ledger.
- Mobile: issue selector chips above one focused card. The photo occupies
  about 52% of the card; reading details and provenance use the remaining
  space. Keep controls touch-sized.
- Bottom dock: 12 month chapters and a week range with W01/Wxx endpoints,
  active month accent, and a factual week preview.

## Content and provenance

- Resolve all displayed content from the selected year/week data; do not copy
  Stitch sample headlines, dates, links, photos, or month colors into UI code.
- Keep image caption, photographer/agency, license, and original-file link
  attached to the image. Keep reporting sources as real external links.
- If an image or source is missing, show the existing verification fallback;
  never infer or invent attribution.

## Interaction

- Preserve the existing week keyboard shortcuts, swipe, wheel, autoplay,
  index overlay, issue selection, and lightbox behavior.
- Respect reduced-motion preferences and visible focus states.
- Do not add page scrolling; only the week index overlay may scroll internally.
