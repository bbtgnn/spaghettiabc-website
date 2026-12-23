# Contact enquiries via Modulo contatti and Cloudflare Email Sending

Visitors need a general enquiry path (tailored experience, press, partnership, formazione, other) distinct from Newsletter signup and Calendly Prenotazione ([#87](https://github.com/bbtgnn/spaghettiabc-website/issues/87)). We ship it as a public page with a server-posted form and email-only delivery — no submission store and no auto-reply in v1. The site is English-only for now ([ADR 0016](0016-temporary-en-only-site.md)).

**Decision:**

- **Public surface:** Modulo contatti at `/contact`, a fixed page like the catalogs (`contactPath()`, dedicated `contact.astro`, `src/surfaces/contact`). Title, subtitle, and the short privacy notice are fields on Impostazioni sito (`contact_title`, `contact_subtitle`, `contact_privacy_notice`), so the page exists on an empty site and Flavia edits the notice once for both `/contact` and Scheda Richiesta.
- **Submission is an EmDash plugin:** `plugins/contact-form` owns everything after the POST. Site code cannot reach EmDash's email pipeline for anonymous visitors (`locals.emdash` has no `email` for them), so a site route needs its own Cloudflare transport and Worker secrets. A plugin sends through `ctx.email`, so the form uses whichever provider is active in EmDash, and the Turnstile keys are plugin settings in the admin. The site keeps the form markup, consent step, and copy; both sides share `@spaghettiabc/contact-form/form`.
- **Delivery:** the provider on Workers is EmDash's `cloudflareEmail` (Cloudflare **Email Sending**, binding `EMAIL`), which also sends system mail; `CONTACT_SENDING_IDENTITY` is its verified sender, set at build time. Every outcome redirects with **303** to the form (`?status=…#contact-form`), and a failure is shown to the visitor. EmDash stops waiting for a provider after 5 seconds without cancelling the send, so the mail may still arrive: that outcome is `unconfirmed`, not an error. `contact_email` on Impostazioni sito is the form destination; footer identity uses the separate `legal_email` (Email / PEC).
- **Fields:** name, email, message; optional topic `tailored` | `press` | `formazione` | `partnership` | `other`. The tailored-experience card links to `/contact?topic=tailored`; the server selects a known topic from the query, so this works without JavaScript. Short privacy notice (`contact_privacy_notice`) next to the form, with link to the privacy policy ([ADR-0012](0012-legal-pages.md)). Scheda Richiesta reuses the same form and plugin route, attributes the enquiry with a hidden experience slug (the title is looked up server-side, since it becomes the mail subject), and omits topic — the Esperienza name is the subject.
- **Spam:** honeypot + rate limit (8 attempts per 15 minutes per IP) + **Cloudflare Turnstile**, for parity with the captcha on the old website's contact form. The site key switches it on for the form and the POST together; with the site key but no secret, submissions fail instead of skipping the check. A token counts only if it was solved on the host the form was posted to, for this form. The rate limit counts in the plugin's D1 storage because SESSION KV has no atomic increment. It stores a salted hash of the visitor IP, never the IP; the salt is in the same database, so the hash is still pseudonymous personal data, and an hourly cron deletes ended windows. If the counters cannot be read, the enquiry is accepted. Turnstile loads only after the Consent Gate purpose `turnstile` ([ADR-0011](0011-consent-gate.md)). Only the spam check and submit button are a server island, so `/contact` and Scheda Richiesta stay shared-cacheable. Turnstile cannot run without JavaScript: those visitors get the mailto fallback.
- **Logs:** Workers must not log names, visitor emails, or message bodies. Since enquiries are not stored, the plugin logs each failed delivery with a fixed cause or provider error code only. EmDash itself logs the recipient (our inbox) and the provider's error when a send fails, and `cloudflareEmail` logs recipient and subject on success, so the subject never contains anything the visitor typed.
- **Local dev:** EmDash's console provider prints the enquiry instead of sending it; staging/production use the real binding ([ADR-0009](0009-node-dev-workers-prod.md)). Seed CTAs on Formazione/About and footer mailto point at the real contact path.
- **Ops (Giovanni):** onboard the sending domain for Cloudflare Email Sending; set the `CONTACT_SENDING_IDENTITY` build variable and the Turnstile keys in the plugin settings before staging/prod send and spam check are relied on ([`DEPLOY.md`](../../DEPLOY.md)).

**Rejected:**

- Installing the EmDash `emdash-cloudflare-form` plugin as drop-in (JSON fields, D1/admin submissions, auto-reply).
- A plugin that only sends mail, called by a site route: its public route would let bots go around Turnstile.
- Contact copy in a `pages` entry: the notice had to be recognized by a block key the admin generates at random, and enquiry Schede could not show it.
- Storing submissions in D1 or surfacing them in admin for v1.
- Auto-reply to the visitor in v1.
- Workers Logs to keep the failed-delivery lines: they stay visible only in the live log. Keeping them would also retain the recipients EmDash logs.
- Turnstile on the public form without Consent Gate.
- The whole form as a server island: only the spam check depends on a cookie, and the fields should not wait for a script.
- Conflating this path with Newsletter or Prenotazione ([ADR-0005](0005-prenotazione-calendly.md)).

**Status:** accepted
