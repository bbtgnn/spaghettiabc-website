# Go-live compliance checklist

Owner-split status of everything needed for public launch under EU/Italian privacy, cookie, and consumer rules. **Not legal advice.**

**Locked:** 2026-12-03 against `main` (clean vs `origin/main`). Re-check code and mark rows Done in the same change that ships them.

| Deeper source | Role |
|---|---|
| [`website-backlog.md`](website-backlog.md) | Engineering backlog (D1–D7, Must ship §) |
| [`flavia-checklist.md`](flavia-checklist.md) | Italian questions, account checks, documents for Flavia |
| [`../research/gdpr-privacy-cookie-compliance.md`](../research/gdpr-privacy-cookie-compliance.md) | Citations, inventory, retention draft, open human Qs |
| [`drafts/`](README.md#drafts) | Provisional legal texts. They assume every "before launch" item here is done |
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
| D-1 | Short notice + privacy-policy link beside the booking embed | **Open** | Text in [`site-copy.md`](drafts/site-copy.md). Gate copy names Calendly/Stripe; backlog §12 still unmet |
| D-2 | Allergy / dietary FAQ copy matches Flavia Q6; new tour-leader FAQ | **Drafted** | Text in [`site-copy.md`](drafts/site-copy.md); goes into the staging admin. The seed is demo data |
| D-3 | Review disclosure line (Omnibus / D.Lgs. 26/2023) | **Drafted** | Text in [`site-copy.md`](drafts/site-copy.md); needs a translatable homepage field |
| D-4 | Amazon affiliate disclosure if applicable | **Not needed** | F-12 = no |
| D-5 | Production D1 + R2 created with `eu` jurisdiction (D6) + ADR + `DEPLOY.md` | **Open** | Irreversible at create; no jurisdiction in `cloudflare.config.ts` |
| D-6 | Staging behind Cloudflare Access, or treat as fully in-scope (D7) | **Open** | Staging loads real Calendly |
| D-7 | Cookie inventory on **production** hostname (incl. CF products) | **Open** | Localhost/Calendly capture in research §13.1 only. Include `__cf_bm`; staging sets no cookie on first load |
| D-8 | Art. 32 notes in `DEPLOY.md` (2FA/passkeys, access list, backup path) | **Partial** | Passkeys/backups mentioned; no compliance access list |
| D-9 | No personal data in Worker logs | **Verify** | Log IDs, never emails/names; EmDash itself logs mail recipients, so Workers Logs stays off (ADR-0013) |
| D-10 | Cloudflare DPA executed; zone security products noted for cookie policy | **Open** | Dashboard + vendor folder |
| D-11 | Draft RoPA one-pager + DSAR / breach runbooks from research inventory | **Drafted**, not reviewed | Includes the retention table. Kept out of this public repo; Flavia/counsel own final |
| D-12 | Future editorial iframe / YouTube / HTML → Consent Gate | **Guardrail** | No embed block type yet; do not add without the gate |
| D-18 | Modulo contatti + system mail: `EMAIL` binding, `CONTACT_SENDING_IDENTITY` build var, enquiry inbox and Turnstile keys in the contact-form plugin settings; real `legal_email`; final `contact_privacy_notice` | **Open** | ADR-0013; `cloudflareEmail` on Workers; form fails closed while the inbox is empty. Without Turnstile keys there is no spam check, and the Turnstile passages in both policies do not apply. Notice text in [`site-copy.md`](drafts/site-copy.md); the seed one is a placeholder |
| D-19 | Email provider at launch matches the privacy policy | **Verify** | The policy names only Cloudflare for contact form messages. If another provider sends them, add it to the policy and the processing register |
| D-20 | Newsletter form replaced by a link to Substack | **Open** | The privacy policy says sign-up happens on Substack; D-15 if a form is wired instead |
| D-21 | Old site switched off | **Open** | When the new one goes live |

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
| L-1 | Privacy policy EN + IT (real informativa) | **Drafted**, not reviewed | F-1, F-2, F-5–F-7, F-9–F-11; D-7 |
| L-2 | Cookie policy EN + IT | **Drafted**, not reviewed | D-7 inventory |
| L-3 | Terms of booking EN + IT (price/VAT, Calendly+Stripe, cancellation, Cod. Cons. art. 59(1)(n)) | **Drafted**, not reviewed | F-7, F-8 |
| L-4 | Allergy wording: tours not suitable, no health data collected | **Drafted**, not reviewed | — |
| L-5 | Photo release IT + EN (parental for under-18) | **Drafted**, do not use before review | Lawyer; F-10 |
| L-6 | RoPA / Art. 30(5); DPIA trigger call | RoPA **drafted**, not reviewed; DPIA call **open** | Lawyer. Omnibus IV will narrow Art. 30(5) once in force |
| L-7 | Guide-licence site disclosure (L. 190/2023) | **Drafted**, not reviewed | F-4; in the terms and the FAQ |
| L-8 | Calendly cookie/controller classification; Google Art. 14 / roles | **Open** | Framed in research |
| L-9 | Review Omnibus disclosure wording | **Drafted**, not reviewed | D-3 |
| L-10 | Confirm EAA microenterprise exemption (or accessibility statement) | **Open** | F-3 |

Seed legal pages are placeholders only, and staging has none (404). The drafts are in [`drafts/`](README.md#drafts).

---

## Flavia (titolare)

Detail and Italian wording: [`flavia-checklist.md`](flavia-checklist.md).

### Answers before launch

| ID | Question | Status |
|---|---|---|
| F-1 | Legal entity, address, P.IVA, CF, REA → footer | **Partial**: name, address, P.IVA as on the old site; CF, REA and legal form missing |
| F-2 | Privacy contact email (+ PEC?) | **Answered**: flavia@spaghettiabc.com; PEC missing |
| F-3 | Fewer than 10 people and under €2M turnover? (EAA) | **Pending** |
| F-4 | Tourist-guide licence required (L. 190/2023)? | **Answered**: Flavia is a licensed tour leader (L-7) |
| F-5 | Named DSAR + breach owner (Flavia; Giovanni tech backup?) | **Answered**: Flavia |
| F-6 | Allergies: **A** (Calendly + separate consent) vs **B** (preferences only; allergies oral) | **Answered**: neither. Preferences only; tours are declared unsuitable for allergies |
| F-7 | Booking retention | **Answered**: deleted by 31 December each year; invoices 10 years |
| F-8 | Cancellation / refund policy | **Answered**: 50% at 15+ days, then none; full refund or new date if Flavia cancels; low numbers never cancel a tour |
| F-9 | Own Stripe account + Calendly/Stripe DPA accepted | **Pending** |
| F-10 | Guest photos published? Written releases? | **Pending** |
| F-11 | How reviews are chosen and verified (1–2 sentences) | **Answered**: Flavia picks the most descriptive ones; link each to Google; not verified |
| F-12 | Amazon `buy_url` affiliate links? | **Answered**: no |
| F-13 | Existing email list has demonstrable consent (before Substack) | **Answered**: already on Substack, opt-in only |

### Setup before launch

| ID | Item | Status | Notes |
|---|---|---|---|
| F-14 | Calendly, both events: optional food preferences question, required terms question | **Open** | Text in [`site-copy.md`](drafts/site-copy.md) |
| F-15 | Create the three legal pages in the site admin | **Open** | From [`drafts/`](README.md#drafts). Editing the seed does not change staging |
| F-16 | Every experience has the right type, and opens the right calendar or the contact form | **Open** | Site admin |
| F-17 | Business name, address, VAT number and email in Impostazioni sito | **Open** | Fills the footer; F-1, F-2 |

### Account checks and documents

Use the lists in [`flavia-checklist.md`](flavia-checklist.md) (Calendly DPA, Stripe, booking questions, deletion tool, GBP access, 2FA; privacy/cookie/terms; RoPA; retention table; vendor contracts; DSAR and breach procedures; photo release; allergy consent if A; review note; affiliate note if yes).

---

## Critical path

1. **Flavia** F-1 → F-9 (and F-11, F-12).
2. **Dev** D-5, D-6, D-7, D-8, D-10, then D-1.
3. **Legal** reviews L-1–L-4. The site can launch on the provisional texts before that.
4. **Dev** D-2, D-3, D-18, D-19, D-20.
5. **Flavia** F-14, F-16, F-17, then F-15.
6. **Dev** D-21 when the new site goes live.
7. Soft-launch check: empty cookie jar → no third-party until Calendly Load; no-JS plain Calendly link works; `schema:check` / `check:workerd` if touching those surfaces.

---

## Done means (unchanged from backlog)

- No third-party request on first load of any public page (staging, empty cookie jar).
- With JS off, pages work; booking via plain Calendly link; consent still grantable.
- Legal pages and footer exist in both locales with **counsel-ready** bodies and real business identity.
- Cookie policy matches the production cookie inventory.
