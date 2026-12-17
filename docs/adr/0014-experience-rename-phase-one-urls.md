# Experience rename phase 1 — language first, catalog under `/experiences`

Issue [#99](https://github.com/bbtgnn/spaghettiabc-website/issues/99) moves domain and product language to **Esperienza** / Experience (Tour as one `kind`, Richiesta for others). Public catalog URLs move to a single English prefix in the same delivery; collection and module slugs stay frozen so the rename stays reversible without a schema collection rename.

**Decision:**

- **Phase 1 (#99):** glossary, public copy, admin collection labels, `kind` on catalog entries, Scheda/catalog UI (Prenotazione vs Richiesta). Stable implementation seams: collection slug `tours`, presentation under `surfaces/tour/`. Public paths are `/experiences` and `/experiences/{slug}` (and `/it/experiences`…), owned by the public route map and the collection `urlPattern`.
- **Phase 2 (later issue):** optional full code/schema rename of the collection and modules (e.g. `tours` → `experiences`), with its own ADR and coordination with [#49](https://github.com/bbtgnn/spaghettiabc-website/issues/49) (localized URL segments).

**Rejected:**

- Split prefixes (`/tours/{slug}` vs `/experiences/{slug}`) or a compound path (`/tours-and-experiences`).
- Full rename of collections and modules inside #99.
- Keeping phase-1 public paths on `/tours` after Giovanni’s path choice (2026-12-17).

**Status:** `accepted` (2026-12-17; path prefix decided by Giovanni — amends the earlier phase-1 path freeze).
