# 2026-12-14 — Decisioni grill

Fonte: grilling Round 1–3 con Chiara su `feat/tour-media-pt` (worktree `spaghettiabc-website-tour-media-pt`).

## Decisioni

- **Superficie:** Scheda Tour + renderer Portable Text condiviso. Fuori scope in questo goal: Sezione Tour in homepage (Sezione Hero tour).
- **Excerpt hero:** nascosto solo in UI; il campo schema `excerpt` resta in CMS e seed.
- **Hero Scheda:** in UI solo `featured_image` (prima di `galleryImages`); repeater CMS `gallery` resta nello schema/seed ma **non** si renderizza in hero (niente thumbs/frecce/stage multi). Lightbox sulla sola featured resta.
- **Immagini inline PT:** stesso `border-radius` e stesso componente lightbox del hero (nav sibling nella sequenza PT della pagina, coerente col pattern hero).
- **Blocco PT `gallery` (dentro `content`):** griglia arrotolata + lightbox con nav sibling **dentro quel blocco** (come `editorial_gallery`); non è il repeater hero CMS. Frecce stage **no**.
- **`editorial_gallery`:** resta griglia; lightbox con nav sibling senza carousel che rompa il layout; frecce stage **solo** sulla hero gallery della Scheda, non sulla griglia editoriale né sul PT `gallery`.
- **EmDash:** solo personalizzazione del rendering Astro del Portable Text; nessun nuovo block type né opzioni admin dedicate al lightbox.
- **ADR (breve, pianificato):** rendering PT custom + lightbox first-party; non contraddice [ADR-0010](../../adr/0010-pages-blocks-composer.md) (Scheda Tour resta su template `tours`, non composer a blocchi pagina).
- **Glossario:** chiarire **excerpt** vs voce «sottotitolo» dove serve; **Scheda gallery** (hero CMS) ≠ **`editorial_gallery`** (blocco kit); nessuna voce glossario per «lightbox» (pattern UI, non concetto di dominio).
- **Branch / worktree:** `feat/tour-media-pt` / `spaghettiabc-website-tour-media-pt`.
- **Processo:** niente commit né merge senza ok esplicito di Chiara.

## Rifiutato / fuori

- Sezione Hero tour in homepage.
- Rimozione del campo `excerpt` dallo schema.
- Portable Text come composer di pagina (blocchi pagina al posto del template Scheda).
- Conversione di `editorial_gallery` in carousel stage.