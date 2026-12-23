# Go-live compliance checklist

Owner-split status of everything needed for public launch under EU/Italian privacy, cookie, and consumer rules. **Not legal advice.**

**Locked:** 2026-12-03 against `main` (clean vs `origin/main`). Re-check code and mark rows Done in the same change that ships them.

| Deeper source | Role |
|---|---|
| [`website-backlog.md`](website-backlog.md) | Engineering backlog (D1–D7, Must ship §) |
| [`flavia-checklist.md`](flavia-checklist.md) | Italian questions, account checks, documents for Flavia |
| [`../research/gdpr-privacy-cookie-compliance.md`](../research/gdpr-privacy-cookie-compliance.md) | Citations, inventory, retention draft, open human Qs |
| ADR-0011, ADR-0012, ADR-0005, ADR-0008 | Consent Gate, legal paths, Calendly, reviews |

---

## Already shipped on `main`

Do not rebuild these.

| Item | Commit / ADR | Code |
|---|---|---|
| Shared Consent Gate + `POST /api/consent` + ≤6 month cookie | `#77`, ADR-0011 | `src/platform/consent-gate/`, `CONSENT_MAX_AGE_SEC` |
| Calendly behind the gate; `hide_gdpr_banner` only after grant | `#77`, ADR-0005 | `src/surfaces/tour/scheda/prenotazione/calendly-embed.astro`, `client.ts` |
| Legal public paths + seed placeholders EN/IT | `#72`, ADR-0012 | `LEGAL_PAGE_SLUGS`, `legalPagePath`, `pages` seed |
| Footer Legal column + Cookie settings withdraw | `#73` | `src/platform/site-chrome/site-footer.astro` |
| Public Google review author photos omitted | `#76`, ADR-0008 | `src/integrations/google-reviews/tour-google-social-proof.ts` |
| Newsletter form inert (no network) | product decision | `src/surfaces/homepage/sezioni/sezione-newsletter.astro` |
| No analytics / ads / chat; Stripe inside Calendly; no DPO | locked decisions | — |

Unrelated to this checklist: editorial hero polish (`1c69088`); EmDash 1.7 (`#78`).

Research §1 still describes pre-gate Calendly — **stale** after `#77`. Prefer this file and the backlog for status.

---

## Dev

### Before launch

| ID | Item | Status | Notes |
|---|---|---|---|
| D-1 | Short notice + privacy-policy link beside the booking embed | **Open** | Gate copy names Calendly/Stripe; backlog §12 still unmet |
| D-2 | Allergy / dietary FAQ copy matches Flavia Q6 | **Blocked** | Seed still invites noting intolerances in the booking form |
| D-3 | Review disclosure line (Omnibus / D.Lgs. 26/2023) | **Open** | Needs Flavia F-11, then a translatable homepage field |
| D-4 | Amazon affiliate disclosure if applicable | **Partial** | `rel="noopener"` already; disclosure UI only if F-12 = yes |
| D-5 | Production D1 + R2 created with `eu` jurisdiction (D6) + ADR + `DEPLOY.md` | **Open** | Irreversible at create; no jurisdiction in `cloudflare.config.ts` |
| D-6 | Staging behind Cloudflare Access, or treat as fully in-scope (D7) | **Open** | Staging loads real Calendly |
| D-7 | Cookie inventory on **production** hostname (incl. CF products) | **Open** | Localhost/Calendly capture in research §13.1 only |
| D-8 | Art. 32 notes in `DEPLOY.md` (2FA/passkeys, access list, backup path) | **Partial** | Passkeys/backups mentioned; no compliance access list |
| D-9 | No personal data in Worker logs | **Verify** | Log IDs, never emails/names; EmDash itself logs mail recipients, so Workers Logs stays off (ADR-0013) |
| D-10 | Cloudflare DPA executed; zone security products noted for cookie policy | **Open** | Dashboard + vendor folder |
| D-11 | Draft RoPA one-pager + DSAR / breach runbooks from research inventory | **Open** | Ops docs; Flavia/counsel own final |
| D-12 | Future editorial iframe / YouTube / HTML → Consent Gate | **Guardrail** | No embed block type yet; do not add without the gate |
| D-18 | Modulo contatti + system mail: `EMAIL` binding, `CONTACT_SENDING_IDENTITY` build var, Turnstile keys in the contact-form plugin settings; real `contact_email` and `legal_email`; final `contact_privacy_notice` | **Open** | ADR-0013; `cloudflareEmail` on Workers; form fails closed on seed `contact_email` placeholder |

### Shortly after launch / when ready

| ID | Item | Status |
|---|---|---|
| D-13 | Re-ask consent on vendor change; re-run prod cookie inventory ≤6 months | Expiry already coded; ops process open |
| D-14 | Automated first-load check: no third-party outside the gate | Open |
| D-15 | Substack: consent checkbox + double opt-in + gate if embed | Deferred until wired |
| D-16 | Optional first-party review avatars ([#75](https://github.com/bbtgnn/spaghettiabc-website/issues/75)) | Optional |
| D-17 | Accessibility audit / statement only if not a microenterprise | Depends on F-3 |

---

## Legal (avvocato / consulente privacy)

| ID | Item | Status | Blocked on |
|---|---|---|---|
| L-1 | Privacy policy EN + IT (real informativa) | **Open** | F-1, F-2, F-5–F-7, F-9–F-11; D-7 |
| L-2 | Cookie policy EN + IT | **Open** | D-7 inventory |
| L-3 | Terms of booking EN + IT (price/VAT, Calendly+Stripe, cancellation, Cod. Cons. art. 59(1)(n)) | **Open** | F-7, F-8 |
| L-4 | Allergy Art. 9 path + consent text if Flavia picks A | **Conditional** | F-6 |
| L-5 | Photo release IT + EN (parental for under-18) | **Conditional** | F-10 |
| L-6 | RoPA / Art. 30(5); DPIA trigger call | **Open** | Research draft + Flavia |
| L-7 | Guide-licence site disclosure if L. 190/2023 applies | **Conditional** | F-4 |
| L-8 | Calendly cookie/controller classification; Google Art. 14 / roles | **Open** | Framed in research |
| L-9 | Review Omnibus disclosure wording | **Open** | F-11 |
| L-10 | Confirm EAA microenterprise exemption (or accessibility statement) | **Open** | F-3 |

Seed legal pages are placeholders only — do not treat them as live notices.

---

## Flavia (titolare)

Detail and Italian wording: [`flavia-checklist.md`](flavia-checklist.md).

### Answers before launch

| ID | Question | Status |
|---|---|---|
| F-1 | Legal entity, address, P.IVA, CF, REA → footer | **Pending** (seed still placeholder VAT/email) |
| F-2 | Privacy contact email (+ PEC?) | **Pending** |
| F-3 | Fewer than 10 people and under €2M turnover? (EAA) | **Pending** |
| F-4 | Tourist-guide licence required (L. 190/2023)? | **Pending** |
| F-5 | Named DSAR + breach owner (Flavia; Giovanni tech backup?) | **Pending** |
| F-6 | Allergies: **A** (Calendly + separate consent) vs **B** (preferences only; allergies oral) | **Pending** — B is simpler/safer |
| F-7 | Booking retention (draft 12–24 months after tour; invoicing → commercialista) | **Confirm** research §13.2 |
| F-8 | Cancellation / refund policy | **Pending** |
| F-9 | Own Stripe account + Calendly/Stripe DPA accepted | **Pending** |
| F-10 | Guest photos published? Written releases? | **Pending** |
| F-11 | How reviews are chosen and verified (1–2 sentences) | **Pending** |
| F-12 | Amazon `buy_url` affiliate links? | **Pending** |
| F-13 | Existing email list has demonstrable consent (before Substack) | Later |

### Account checks and documents

Use the lists in [`flavia-checklist.md`](flavia-checklist.md) (Calendly DPA, Stripe, booking questions, deletion tool, GBP access, 2FA; privacy/cookie/terms; RoPA; retention table; vendor contracts; DSAR and breach procedures; photo release; allergy consent if A; review note; affiliate note if yes).

---

## Critical path

1. **Flavia** F-1 → F-9 (and F-11, F-12).
2. **Dev** D-5, D-6, D-7, D-8, D-10, then D-1.
3. **Legal** L-1–L-3 (and L-4 if A) into admin `pages`.
4. **Dev** D-2 / D-3 / D-4 once answers exist.
5. Soft-launch check: empty cookie jar → no third-party until Calendly Load; no-JS plain Calendly link works; `schema:check` / `check:workerd` if touching those surfaces.

---

## Done means (unchanged from backlog)

- No third-party request on first load of any public page (staging, empty cookie jar).
- With JS off, pages work; booking via plain Calendly link; consent still grantable.
- Legal pages and footer exist in both locales with **counsel-ready** bodies and real business identity.
- Cookie policy matches the production cookie inventory.
