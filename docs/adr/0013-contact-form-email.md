# Contact enquiries via Modulo contatti and Cloudflare Email Sending

Visitors need a general enquiry path (press, partnership, formazione, other) distinct from Newsletter signup and Calendly Prenotazione ([#87](https://github.com/bbtgnn/spaghettiabc-website/issues/87)). We ship it as a bilingual public page with a server-posted form and email-only delivery — no submission store and no auto-reply in v1.

**Decision:**

- **Public surface:** Modulo contatti at `/contact` (EN) and `/it/contact` (IT), via a `pages` entry slug `contact`, named slug `CONTACT_PAGE_SLUG`, `contactPath()`, dedicated `contact.astro`, and a `src/surfaces/contact` form module; page intro comes from the `pages` entry.
- **Delivery:** `POST /api/contact` on Workers uses the Cloudflare **Email Sending** `send_email` binding; success redirects with **303** to `/contact?status=…`. `contact_email` on Impostazioni sito is both the public footer mailto and the form destination.
- **Fields:** name, email, message; optional topic `press` | `formazione` | `partnership` | `other`. Privacy short notice editable in seed, with link to the privacy policy ([ADR-0012](0012-legal-pages.md)).
- **Spam v1:** honeypot + rate limit. Turnstile only if needed later, behind the shared Consent Gate ([ADR-0011](0011-consent-gate.md)).
- **Local dev:** abstract email transport on Node; no PII in logs; staging/production use the real binding ([ADR-0009](0009-node-dev-workers-prod.md)). Seed CTAs on Formazione/About and footer mailto point at the real contact path.
- **Ops (Giovanni):** onboard the sending domain for Cloudflare Email Sending and set the approved `from` address before staging/prod send is relied on.

**Rejected:**

- Installing the EmDash `emdash-cloudflare-form` plugin as drop-in (JSON + Turnstile); we may mirror only the `send_email` binding idea.
- Storing submissions in D1 or surfacing them in admin for v1.
- Auto-reply to the visitor in v1.
- Turnstile on the public form without Consent Gate.
- Conflating this path with Newsletter or Prenotazione ([ADR-0005](0005-prenotazione-calendly.md)).

**Status:** proposed