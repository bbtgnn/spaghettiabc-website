# 2026-12-14 — Puntatori codice

Snapshot @ `670a488` su branch `feat/tour-media-pt` (worktree `spaghettiabc-website-tour-media-pt`).

## Scheda Tour

- `src/surfaces/tour/scheda/scheda-tour.astro` — `PortableText` con renderer default (nessun serializer custom ancora).
- `src/surfaces/tour/scheda/scheda-tour.ts` — `buildSchedaTour`, excerpt, `galleryImages`.
- `src/surfaces/tour/scheda/scheda-tour-hero-prenota-split.astro` — UI gallery hero, render excerpt; a `670a488` senza frecce stage né lightbox.

## Kit editoriale (media connavicanti)

- `src/surfaces/editorial/editorial-blocks.astro` — `.editorial-media__frame` (`border-radius: 0.75rem`, …).
- `src/surfaces/editorial/blocks/editorial-gallery.astro`
- `src/surfaces/editorial/blocks/editorial-prose.astro` (prose / PT nei blocchi editoriali)

## Route

- `src/pages/tours/[slug].astro` — ingresso pubblico Scheda (EN).
- Pagine `src/pages/it/tours/**` — generate (`npm run sync:locale-pages`); non editare a mano.

## Seed / contenuto

- `seed/seed.json` — collection `tours`: `featured_image`, repeater `gallery`; corpo `content` Portable Text.
- Corpi tour in seed @ `670a488`: solo testo, senza righe gallery né immagini inline PT nei fixture.

## ADR e skill

- [ADR-0010 — Pages vs blocks composer](../../adr/0010-pages-blocks-composer.md)
- `.agents/skills/building-emdash-site/SKILL.md`

## Portable Text custom

- Nessun serializer / modulo PT dedicato sotto `src/` @ `670a488`.

## Sovrapposizione branch gemello

- Worktree `feat/frameless-images` (`spaghettiabc-website-feat-frameless-images`): tocca gli stessi punti (hero Scheda, media editoriale, seed).
- Rispetto a quel lavoro, `feat/tour-media-pt` @ `670a488` risultava dietro PR [#96](https://github.com/spaghettiabc/spaghettiabc-website/pull/96) (stesso commit di riferimento).
- Wiki gemella: [frameless images](../frameless-images/index.md) — la cartella `docs/wiki/frameless-images/` esiste sul branch `feat/frameless-images` finché non viene mergiata qui.