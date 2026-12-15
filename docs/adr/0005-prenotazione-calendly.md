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

## Amendment (proposed 2026-12-15, [#99](https://github.com/bbtgnn/spaghettiabc-website/issues/99))

Catalog entries are **Esperienze** / Experiences; **Tour** is `kind` tour. Non-tour entries (`kind` other) use **Richiesta** (enquiry) on the Scheda, not Calendly — see [`GLOSSARY.md`](../../GLOSSARY.md).

**Decision (amendment):**

- Calendly **Prenotazione** on Scheda Esperienza applies only when `kind` is `tour`.
- For a tour, the effective URL is the entry's `calendly_url` when non-empty, else the default on Impostazioni sito, else no embed. `kind` governs whether Calendly may appear; an empty `calendly_url` does not mean «not a tour».
- For `kind` other, Calendly is never embedded; `calendly_url` is ignored even if set.
- The Impostazioni sito default Calendly URL is a **fallback for tours only**, not a way to make every catalog entry bookable.

**Supersedes (within this ADR):** «With a default set, every Tour without its own URL is bookable; there is no per-tour opt-out until a real case needs one.» Per-offer non-tour experiences are the real case; opt-out is `kind` other, not an empty URL.

**Status:** amendment `proposed` — Giovanni sign-off required before merge ([adr-plan](../wiki/experience-rename-99/adr-plan.md)).
