# Composable Pages live in a `pages` collection

Editors need a page composer for freeform surfaces (About, Formazione, and similar) — not a fixed Astro field bag. EmDash’s versioned `blocks` field is the composer; a routable `pages` collection is where those compositions live.

**Decision:** add a routable `pages` collection with `urlPattern: "/{slug}"`. Each entry has a title and a translatable `content` field of type `blocks`, rendered by a root `[slug].astro` route via `<Blocks>` + a typed component map. Shared **editorial** block types (`editorial_prose`, `editorial_split`, `editorial_image`, `editorial_gallery`, `editorial_quote`) are defined once under `blockTypes`. Formazione moves from the single-entry `training` collection onto a `pages` entry at `/training`. On `libri`, only the body field becomes `blocks` (same allowed types); Scheda Edizione chrome (cover, buy, scalars) stays. The body field slug is `composed_body` (admin label “Content”) because EmDash’s expand migration cannot reuse the old `content` slug after removing the Portable Text field. Homepage, Catalogo Tour, and Scheda Tour stay on their existing collections and templates.

**Rejected:** homepage flat-field composition; Portable Text custom blocks as the page composer; keeping Formazione as a one-off single-entry collection while adding Pages beside it; replacing whole Scheda Edizione with a Pages entry.

**Consequences:** ADR-0001 / ADR-0003 no longer cover Formazione (that landing is a `pages` entry). Reserved public first segments (`tours`, `books`, `_emdash`, …) must not be used as page slugs. Schema change goes through seed + `schema:generate` for collections, fields, and `blockTypes` (`scripts/schema/*` diffs and emits block-type ops in **pre**; `schema:check` / `schema:verify` cover them). Local wipe/reseed and staging `schema:apply` both create the five `editorial_*` types from migrations before `pages.content` / `libri.composed_body`. Staging Formazione/libro content still needs a cutover for the body field change.

**Status:** accepted
