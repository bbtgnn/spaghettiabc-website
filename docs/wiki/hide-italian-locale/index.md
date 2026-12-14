# Hide Italian locale (public)

Session wiki for temporarily hiding Italian on the public site while keeping bilingual EmDash editing.

**Anchors (2026-12-14):** tracking [#97](https://github.com/bbtgnn/spaghettiabc-website/issues/97); branch `hide-italian-locale`; worktree `spaghettiabc-website-hide-italian-locale`; branched from `670a488` (same as `origin/main` at branch time). PR title will end with `(#97)`.

## Goal

- [goal.md](./goal.md) — Temporary reversible public Italian hide; bilingual CMS retained; re-enable via allowlist flip.

## Decisions

- [decisions.md](./decisions.md) — Rounds 1–4 (**2026-12-14**): scope B public off + bilingual admin; `/it`→EN **302** + switcher gone + `publicLocales` flag; keep generating `it/` + SEO EN-only + ADR before code + re-enable via allowlist flip; redirect = ADR 0007 inverted; Base/shell early redirect + middleware safety net; code only after Giovanni ok (or proceed-in-parallel).

## Seams

- [seams.md](./seams.md) — Code facts as of `670a488` (2026-12-14 explore brief): public locale allowlists, no middleware, `/it` serves IT, SEO, public-only gate recommendation. Seams ingest does not settle Round 3.

## Open questions

- [open-questions.md](./open-questions.md) — Design frontier empty; ADR 0013 proposed; waiting on Giovanni before implement.
