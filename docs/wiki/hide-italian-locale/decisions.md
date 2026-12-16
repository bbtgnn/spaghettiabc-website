# Decisions (Round 1)

Settled in the chief-of-staff session on **2026-12-14**. Branch HEAD at session start: `670a488` (same commit as `origin/main` when `hide-italian-locale` was branched). Tracking: [#97](https://github.com/bbtgnn/spaghettiabc-website/issues/97).

## Public hide scope = B

**2026-12-14:** Public Italian is out of sight for visitors under scope **B**:

- No language switcher option for IT.
- No IT `hreflang` / sitemap entries for Italian.
- `/it` must not serve Italian content (response settled in Round 2–4: 302 to paired EN else EN home; see below).

## EmDash admin keeps EN+IT editing

**2026-12-14:** The EmDash admin continues to expose English and Italian editing. The hide is a **public** surface change only; bilingual CMS content and workflows stay.

## Wiki location

**2026-12-14:** This session record lives at `docs/wiki/hide-italian-locale/` (this folder). Index: [index.md](./index.md).

## Tracking issue

**2026-12-14:** Work is tracked as [bbtgnn/spaghettiabc-website#97](https://github.com/bbtgnn/spaghettiabc-website/issues/97).

## Branch and worktree

**2026-12-14:**

- Git branch: `hide-italian-locale`
- Cursor worktree folder: `spaghettiabc-website-hide-italian-locale`
- Base commit when branched: `670a488`

---

# Decisions (Round 2)

Settled **2026-12-14** (user accepted all Round 2 recommendations). Tracking: [#97](https://github.com/bbtgnn/spaghettiabc-website/issues/97).

## Q5 — `/it/...` → EN equivalent, 302 while temporary

**2026-12-14:** Public requests under `/it/...` redirect to the English equivalent path. Use **302** while the hide is temporary (not 301 yet).

## Q6 — Language switcher when only EN is public

**2026-12-14:** The language switcher disappears entirely from the navbar / Site Chrome when only English is a public locale (no EN/IT controls; not a disabled IT option). Chiara reconfirmed **2026-12-14**.

## Q7 — Single public allowlist / flag

**2026-12-14:** One public allowlist/flag (public locales = e.g. `['en']`). CMS stays bilingual. No scattered patches. Do **not** remove `it/` generation as the hide mechanism.

## Q8 — Branch and PR naming

**2026-12-14:** Keep branch name `hide-italian-locale`. The PR title will end with `(#97)`.

---

# Decisions (Round 3)

Settled **2026-12-14** (user accepted all Round 3 recommendations). Tracking: [#97](https://github.com/bbtgnn/spaghettiabc-website/issues/97).

## Q9 — Keep generating `it/` pages; single gate redirects `/it/*` → EN with 302

**2026-12-14:** Continue generating `it/` pages. A **single gate** redirects public `/it/*` to the English equivalent with **302**. Do not remove generation as the hide mechanism.

## Q10 — SEO only EN

**2026-12-14:** Public SEO is English-only: no Italian sitemap entries and no IT `hreflang` alternates (aligned with Round 1 scope B and the public allowlist).

## Q11 — Draft ADR before implementing

**2026-12-14:** Draft an ADR on temporary public locale availability for Giovanni **before** implementing the hide in product code.

## Q12 — Re-enable via allowlist flip; keep IT content

**2026-12-14:** When asked to re-enable Italian publicly, do it with an **allowlist flip** in a **dedicated PR**. Do **not** delete Italian content.

---

# Decisions (Round 4)

Settled **2026-12-14** (user accepted all Round 4 recommendations). Redirect target, gate placement, and ADR→code sequencing. Tracking: [#97](https://github.com/bbtgnn/spaghettiabc-website/issues/97).

## Q13 — Redirect target = ADR 0007 inverted (not naive `/it` strip)

**2026-12-14:** Map `/it/...` → English by the **ADR 0007** pairing rule inverted: resolve the **paired EN entry**, else EN home `/`. Do **not** naively strip the `/it` prefix.

## Q14 — `publicLocales` single source; middleware redirect gate (not Base)

**2026-12-14:**

- One **`publicLocales`** allowlist as the single source of truth, plus a shared helper for callers.
- **Early redirect** in Base/shell when content context is available for pairing (ADR 0007 inverted).
- **Safety-net middleware** redirects to EN home `/` when there is no content context for pairing.

**2026-12-16 (amend):** Astro HTML streaming forbids `Astro.redirect()` from layouts (`ResponseSentError`). The public gate is **middleware only**: resolve paired EN via path→entry + `localeSwitchHref`, else `/`. Base no longer redirects.

## Q15 — Draft ADR first; code after Giovanni ok (or explicit proceed-in-parallel)

**2026-12-14:** Draft the ADR first, ping Giovanni. Implement product code only after his ok, or after an **explicit proceed-in-parallel** go-ahead.
