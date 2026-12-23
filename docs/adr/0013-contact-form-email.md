# Contact enquiries via Modulo contatti and Cloudflare Email Sending

Visitors need a general enquiry path (press, partnership, formazione, other) distinct from Newsletter signup and Calendly Prenotazione ([#87](https://github.com/bbtgnn/spaghettiabc-website/issues/87)). We ship it as a public page with a server-posted form and email-only delivery — no submission store and no auto-reply in v1. The site is English-only for now ([ADR 0016](0016-temporary-en-only-site.md)).

**Decision:**

- **Public surface:** Modulo contatti at `/contact`, a fixed page like the catalogs (`contactPath()`, dedicated `contact.astro`, `src/surfaces/contact`). Title, subtitle, and the short privacy notice are fields on Impostazioni sito (`contact_title`, `contact_subtitle`, `contact_privacy_notice`), so the page exists on an empty site and Flavia edits the notice once for both `/contact` and Scheda Richiesta.
- **Delivery:** `POST /api/contact` on Workers uses the Cloudflare **Email Sending** `send_email` binding (`EMAIL`, shared with EmDash `cloudflareEmail` for system mail); every outcome redirects with **303** to the form (`?status=…#contact-form`). `contact_email` on Impostazioni sito is the form destination; footer identity uses the separate `legal_email` (Email / PEC). `CONTACT_SENDING_IDENTITY` is the verified sending identity Cloudflare may send as (Worker secret + build-time env for the CMS email plugin).
- **Fields:** name, email, message; optional topic `press` | `formazione` | `partnership` | `other`. Short privacy notice (`contact_privacy_notice`) next to the form, with link to the privacy policy ([ADR-0012](0012-legal-pages.md)). Scheda Richiesta reuses the same form and `POST /api/contact`, attributes the enquiry with a hidden experience slug (the title is looked up server-side, since it becomes the mail subject), and omits topic — the Esperienza name is the subject.
- **Spam:** honeypot + SESSION-KV rate limit. Nothing on the form depends on a cookie, so `/contact` and Scheda Richiesta stay shared-cacheable and work without JavaScript.
- **Local dev:** abstract email transport on Node prints the would-be enquiry on the local console (no Cloudflare send); Workers must not log names, visitor emails, or message bodies; staging/production use the real binding ([ADR-0009](0009-node-dev-workers-prod.md)). Seed CTAs on Formazione/About and footer mailto point at the real contact path.
- **Ops (Giovanni):** onboard the sending domain for Cloudflare Email Sending; set `CONTACT_SENDING_IDENTITY` before staging/prod send is relied on.

**Rejected:**

- Installing the EmDash `emdash-cloudflare-form` plugin as drop-in (JSON fields, D1/admin submissions, auto-reply); we mirror `send_email` only.
- Contact copy in a `pages` entry: the notice had to be recognized by a block key the admin generates at random, and enquiry Schede could not show it.
- Storing submissions in D1 or surfacing them in admin for v1.
- Auto-reply to the visitor in v1.
- Cloudflare Turnstile in v1: it needs JavaScript and a Consent Gate step before anyone can write, and the consent cookie makes both pages uncacheable. Reconsider if spam gets past the honeypot and rate limit.
- The form as a server island: islands load by script, so the form would stop working without JavaScript.
- Conflating this path with Newsletter or Prenotazione ([ADR-0005](0005-prenotazione-calendly.md)).

**Status:** accepted
