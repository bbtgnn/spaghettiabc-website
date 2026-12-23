# Compliance backlog: website, code, infrastructure

Everything the site needs before and shortly after public launch to meet EU and Italian privacy, cookie, and consumer rules. Evidence, citations, and the legal reasoning live in [`docs/research/gdpr-privacy-cookie-compliance.md`](../research/gdpr-privacy-cookie-compliance.md); what Flavia must check, decide, and produce is in [`flavia-checklist.md`](flavia-checklist.md). Owner-split go-live status (Dev / Legal / Flavia) vs current `main` is in [`go-live-checklist.md`](go-live-checklist.md).

This is not legal advice. Policy text and the legal judgement calls marked below need a lawyer.

**Status:** locked 2026-12-01. Update this file in the same change that ships or reverses an item.

## Already decided

- Calendly stays embedded behind a consent step, with a plain Calendly link as fallback (research Q12, option A).
- No analytics, ads, or chat widgets on the site.
- No DPO.
- Newsletter provider will be Substack. The homepage form stays inert until it is wired with consent.
- Tour payment is **Stripe inside the Calendly embed** (not SumUp, not a separate external payment link). Privacy/cookie notices and Terms of booking must name Stripe as part of the booking path; the consent gate already covers Stripe because it loads with Calendly.
- Book pages link out to Amazon through `buy_url`.

## Decisions Giovanni owns before building

Each of these touches public URLs, schema shape, or hosting, so it needs a proposal and an ADR (AGENTS.md).

| # | Decision | Recommendation | Why it matters |
|---|---|---|---|
| D1 | Consent architecture | No site-wide banner. A shared consent gate in front of every third-party embed (click to load), remembered in a first-party technical cookie that expires in at most 6 months, plus a "Cookie settings" link in the footer to withdraw. | With no analytics, the only non-technical trackers are embeds. The Garante accepts any method that gives valid consent (FAQ Q11) and requires asking again after 6 months (FAQ Q10). |
| D2 | Consent without JavaScript | The gate is a `<form method="post">` to a small endpoint that sets the consent cookie and redirects back, so consent works without JS. Fallback link always visible. | Public pages must work without JS (AGENTS.md). Today the no-JS path is an SSR iframe, which loads Calendly before any choice. |
| D3 | Calendly cookie banner | Keep `hide_gdpr_banner=1` only once the site's gate runs before load. Otherwise drop the parameter. | Calendly says cookies run even when its banner is hidden, and loading should wait for consent. |
| D4 | Where legal text lives | Prefer `pages` entries (ADR-0010) with editorial blocks so Flavia and the lawyer can update wording without a deploy. Hard-coded Astro pages only if counsel needs a frozen layout. | `#62` already routes freeform pages through `[slug].astro`; policies change when vendors change. |
| D5 | Legal page URLs | `/privacy-policy`, `/cookies-policy`, and `/terms-of-service` as `pages` slugs (IT mirrors via existing `[slug].astro`). Own the slugs in the Public route map as `LEGAL_PAGE_SLUGS` + `legalPagePath` (ADR-0012); do **not** add them to `RESERVED_ROOT_SEGMENTS` — the catch-all must serve them. Avoid collisions with `tours` / `books` / `it` / `_emdash`. | Public URLs are hard to change once linked from Calendly, Substack, and emails. |
| D6 | Production data location | Create the production D1 database and R2 bucket with the `eu` jurisdiction. Check what staging was created with. | Cloudflare only lets you set the jurisdiction at creation; it cannot be changed later. |
| D7 | Staging exposure | Put staging behind Cloudflare Access, or treat it as fully in scope (same gate, same policies). | Staging loads the real Calendly event and is publicly reachable. |

## Must ship before public launch

### Infrastructure

1. **EU jurisdiction for production D1 and R2** (D6), recorded in `DEPLOY.md`.
2. **Staging access** (D7).
3. **No personal data in Worker logs.** Workers Logs keep entries 3 days (Free) or 7 days (Paid) and cannot be deleted per person. Log IDs, never emails or names.
4. **Admin security (GDPR Art. 32).** Every EmDash admin account on passkeys or 2FA; a short list in `DEPLOY.md` of who has access to the Cloudflare, Calendly, Google, and Substack accounts; a written backup and restore path for D1 and R2.
5. **Cookie inventory on the production hostname.** Note which Cloudflare security products are on (Bot Fight Mode sets `__cf_bm`), then capture every cookie jar in DevTools, Application tab. Localhost does not show Cloudflare cookies. The result feeds the cookie policy.

### Consent gate

6. **Shared consent gate component** (D1, D2): ~~one component in `src/components/` with a consent endpoint. Before consent it renders a placeholder that names the provider, says what loading it means, and offers "Load" plus a direct link. After consent it renders the embed.~~ **Done (ADR-0011):** `src/platform/consent-gate/` + `POST /api/consent`.
7. **Calendly behind the gate.** ~~`src/surfaces/tour/scheda/prenotazione/calendly-embed.astro` and `client.ts` must not render the iframe or inject `widget.js` until consent. The live capture showed the embed pulls Calendly, Stripe (`js.stripe.com`, `m.stripe.network`), Google reCAPTCHA, Segment, Google Analytics and Tag Manager, Facebook, Sprig, Braze, and Datadog. The gate covers the whole bundle. Then apply D3. Rewrite ADR-0005 to the new decision.~~ **Done:** purpose `calendly`; `hide_gdpr_banner` only post-grant; ADR-0005 updated.
8. **CMS / editorial third-party embeds behind the same gate.** Today’s `editorial_*` block kit has no YouTube/iframe type, but Portable Text or a future block can still introduce third-party media. Any new embed/iframe/video/HTML block (or prose embed mark) must render through the gate so Flavia cannot load YouTube before consent.
9. **Footer "Cookie settings" link** that reopens choices and lets visitors withdraw consent. **Done:** Legal column posts `intent=withdraw` to `/api/consent`.

### Pages and shared layout

10. **Legal pages** (D4, D5), EN and IT: Privacy policy, Cookie policy, Terms of booking (price including VAT, how booking and payment work via Calendly+Stripe, cancellation policy, and the statement that the 14-day withdrawal right does not apply to leisure services on a set date, Codice del Consumo art. 59(1)(n)). **Done (ADR-0012):** public paths `/privacy-policy`, `/cookies-policy`, `/terms-of-service` and seed placeholders Flavia can edit via `pages`. **Still open:** counsel-ready policy bodies (Flavia + lawyer). `[slug].astro` is on the Public route map locale allowlist — no new Astro route files unless D4 picks hard-coded pages.
11. **Site footer.** ~~There is no footer today.~~ **Partial:** Atelier `src/platform/site-chrome/site-footer.astro` on Base with brand/menu/credit + `site_globals` business fields + hardcoded Legal column via `legalPagePath` / `LEGAL_PAGE_SLUGS` + Cookie settings withdraw (§9). Italian law still requires real P.IVA / address values (DPR 633/1972 art. 35; D.Lgs. 70/2003 art. 7) — Flavia must supply them (seed placeholders for now). **Still open:** counsel-ready legal bodies remain §10.
12. **Short notice next to the booking embed.** One line saying booking is handled by Calendly, with a link to the privacy policy.

### Content-driven code

13. **Reviewer photos — first-party media (follow-up).** Visitor IP leak from hotlinked `authorPhotoUri` is closed: public `featured` strips the URI, Sezione Tour shows author name only with no avatar (ADR-0008). Remaining: optionally copy photos into site media during a scheduled plugin sync so the rail can show real avatars without hitting Google — [#75](https://github.com/bbtgnn/spaghettiabc-website/issues/75) (rolling ≤30-day refresh vs GBP content-cache rule).
14. **Review disclosure.** Next to the reviews, a short line on where they come from and how they are selected. The Omnibus reform (D.Lgs. 26/2023, amending the Codice del Consumo) requires saying whether and how reviews are checked to come from real customers. Make it a translatable homepage field.
15. **Dietary and allergy copy.** The tour FAQ in `seed/seed.json` asks guests to note intolerances in the booking form. Allergies and coeliac disease are health data (GDPR Art. 9). Update the FAQ copy to match Flavia's decision ([checklist](flavia-checklist.md), question 6).
16. **Amazon links.** `buy_url` links open with `rel="noopener noreferrer"`. If any link is an affiliate link, show a short disclosure next to it.

### Newsletter

17. **Keep the form inert until Substack is wired.** When it is: an unticked consent checkbox, a link to the privacy policy, and Substack's double opt-in. A Substack embed is a third-party iframe and goes behind the consent gate; a plain link out to the Substack page needs no gate.

### Modulo contatti

17b. **Enquiry form + EmDash system email via Email Sending + Turnstile** ([#87](https://github.com/bbtgnn/spaghettiabc-website/issues/87), ADR-0013). Code path shipped: `/contact`, `plugins/contact-form`, `cloudflareEmail` on Workers (`EMAIL` binding), honeypot, rate limit (salted IP hash in D1), Turnstile behind Consent Gate purpose `turnstile`. **Still open before relying on staging/prod:** onboard sending domain; set the `CONTACT_SENDING_IDENTITY` build var; enter the Turnstile keys in the plugin settings; replace seed `contact_email` placeholder; counsel-ready Art. 13 notice in `contact_privacy_notice` (seed has draft basis/retention for inventory G / go-live F-2).

## Shortly after launch

18. Ask for consent again when the cookie expires (at most 6 months) or when the vendor list changes (FAQ Q10).
19. An automated check that the first-load HTML of every public page requests nothing third-party outside the gate, run before merging changes to embeds or layout.
20. Re-run the production cookie inventory every 6 months and whenever Calendly or Cloudflare settings change.
21. Accessibility: check whether the European Accessibility Act applies (D.Lgs. 82/2022 exempts microenterprises providing services). If it applies, audit and publish an accessibility statement.

## Docs to update as items land

- ADR-0012 landed (D4–D5 legal page paths + `LEGAL_PAGE_SLUGS` / `legalPagePath`).
- ADR-0011 landed (D1–D2 Consent Gate); ADR-0005 rewritten for post-consent Calendly; ADR-0008 (review storage and photos).
- New ADRs still needed: D6 (EU jurisdiction).
- `docs/site-structure.md`: rewrite the Newsletter section once Substack ships.
- `DEPLOY.md`: jurisdiction, staging access, admin accounts, backups.

## Done means

- No third-party request on first load of any public page, checked in the browser on staging with an empty cookie jar.
- With JS off, every page works, booking is reachable through the plain Calendly link, and consent can still be given.
- Legal pages and footer exist in both locales.
- `npm run schema:check` and `npm run check:workerd` pass.
- The cookie policy matches the production cookie inventory.
