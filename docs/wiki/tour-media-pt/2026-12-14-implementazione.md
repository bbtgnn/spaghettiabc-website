# 2026-12-14 — Implementazione tour-media-pt

Branch `feat/tour-media-pt`, worktree `spaghettiabc-website-tour-media-pt`. Allineato a [decisioni grill](./2026-12-14-decisioni-grill.md).

## File toccati

| Area | File |
|------|------|
| Seed fixture | `seed/seed.json` — `tour-polignano` / `tour-polignano-it`: repeater `gallery`, PT `image` inline |
| Lightbox platform | `src/platform/media/media-lightbox.astro`, `src/platform/media/lightbox-src.ts`, `src/platform/styles/media.css` |
| Portable Text | `src/platform/portable-text/site-portable-text.astro`, `pt-image.astro`, `pt-gallery.astro`, `pt-image-context.ts`, `pt-image-context-cleanup.astro` |
| Layout | `src/layouts/base.astro` — mount lightbox root |
| i18n | `src/platform/i18n/ui.ts` — stringhe lightbox + frecce hero |
| Scheda | `scheda-tour.astro`, `scheda-tour-hero-prenota-split.astro` |
| Editoriale | `editorial-prose/split/duo/gallery.astro` |
| ADR | `docs/adr/0013-portable-text-media-rendering.md`, index in `docs/adr/README.md` |
| Glossario | `GLOSSARY.md` — excerpt, gallery hero vs `editorial_gallery` |

## Verifica rapida

1. `npm run dev` nel worktree (reseed da seed aggiornato).
2. EN: `/tours/polignano-food-tour` — hero con 3 immagini (featured + 2 gallery), frecce stage, lightbox; body con immagine PT arrotondata; nessun excerpt sotto il titolo.
3. IT: `/it/tours/tour-enogastronomico-polignano` — stesso comportamento in italiano.
4. Pagina con blocco `editorial_gallery` (es. Libro internazionale): griglia invariata, click → lightbox con prev/next nel blocco.

## Riferimenti

- [Puntatori codice](./2026-12-14-puntatori-codice.md)
- [ADR-0013](../../adr/0013-portable-text-media-rendering.md)