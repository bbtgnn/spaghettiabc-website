# Goal

**2026-12-14** ([#97](https://github.com/bbtgnn/spaghettiabc-website/issues/97); base `670a488`):

Temporarily hide Italian on the **public** site so visitors do not discover or consume IT pages, while keeping the change **reversible** and leaving the **bilingual CMS** (EmDash admin EN+IT editing) intact.

Settled outcome and mechanism (Rounds 1–4): public switcher off; SEO EN-only; `/it/*` **302** to paired EN (ADR 0007 inverted) else EN home; keep generating `it/`; single `publicLocales` allowlist; re-enable via allowlist-flip PR. Product code waits on draft ADR + Giovanni ok (or explicit proceed-in-parallel). Full record: [decisions.md](./decisions.md). Next steps: [open-questions.md](./open-questions.md).
