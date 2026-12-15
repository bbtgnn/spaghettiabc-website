# Experience rename phase 1 — language without URL churn

Issue [#99](https://github.com/bbtgnn/spaghettiabc-website/issues/99) moves domain and product language to **Esperienza** / Experience (Tour as one `kind`, Richiesta for others) while avoiding a hard-to-reverse public URL and schema rename in the same delivery.

**Decision:**

- **Phase 1 (#99):** glossary, public copy, admin collection labels, `kind` on catalog entries, Scheda/catalog UI (Prenotazione vs Richiesta). Stable implementation seams: collection slug `tours`, presentation under `surfaces/tour/`, public paths `/tours` and `/tours/{slug}` via the public route map.
- **Phase 2 (later issue):** optional full code/schema rename and public path move (e.g. `/experiences`), with its own ADR and coordination with [#49](https://github.com/bbtgnn/spaghettiabc-website/issues/49) (localized URL segments).

**Rejected:**

- Full rename of collections, modules, and public URLs inside #99.
- Moving catalog public URLs to `/experiences` without a dedicated decision and locale routing work.

**Status:** `proposed` (2026-12-15; Giovanni sign-off required before merge — [adr-plan](../wiki/experience-rename-99/adr-plan.md)).