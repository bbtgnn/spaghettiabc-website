# Prenotazione via an embedded Calendly

A Tour is booked through an embedded Calendly; payment is collected by **Stripe inside that Calendly flow**, not by a separate checkout on this site ([#15](https://github.com/bbtgnn/spaghettiabc-website/issues/15), [#22](https://github.com/bbtgnn/spaghettiabc-website/issues/22), [#24](https://github.com/bbtgnn/spaghettiabc-website/issues/24)).

**Decision:**

- The Scheda Tour embeds Calendly directly in its booking column.
- The effective URL is the Tour's `calendly_url` when it is non-empty, else the default on Impostazioni sito, else no embed. With a default set, every Tour without its own URL is bookable; there is no per-tour opt-out until a real case needs one.
- Payment runs through Calendly's Stripe integration; this site does not host a cart or its own payment form. Stripe cookies and scripts load with the embed, so any consent gate in front of Calendly also covers Stripe.
- The embed loads only after a Consent Gate grant for purpose `calendly` (shared cookie + POST endpoint — [ADR-0011](0011-consent-gate.md)). Scheda mounts it via `prenotazione-embed.astro` as an Astro **server island** (`server:defer`) so cookie-personalized HTML stays off the cacheable page shell; the island fallback is the unconsented gate (POST + plain Calendly link) for no-JS. After consent the island SSR-renders the iframe and the component script may swap in the Calendly widget for sizing and theming. `hide_gdpr_banner` is applied only on the post-consent embed URL ([`docs/compliance/website-backlog.md`](../compliance/website-backlog.md) §7 / D3).

**Rejected:**

- A cart, checkout, or payment form on this site.
- SumUp or a separate post-booking payment link as the primary path.
- A sheet dialog opened from a «Prenota» button, and an inline embed below the gallery. Both were built and compared on the real Scheda; the embed in the column won.
- A framework island for the embed.
