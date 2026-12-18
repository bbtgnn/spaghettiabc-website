# Shared Consent Gate for third-party embeds

With no analytics, the only non-technical trackers are embeds (and Turnstile when configured). Rather than a site-wide banner or a per-vendor consent stack, every third-party embed sits behind one first-party **Consent Gate**: click-to-load placeholder, POST grant that works without JavaScript, one technical cookie that stores granted purpose tokens and expires in at most 6 months, and a withdraw path for footer Cookie settings ([`docs/compliance/website-backlog.md`](../compliance/website-backlog.md) D1–D2). Calendly Prenotazione and Modulo contatti Turnstile (`turnstile`) are the provider adapters; editorial/Substack embeds reuse the same gate when they ship. Cookie-branched embed HTML is loaded as an Astro server island so a future shared route cache can keep the page shell without `Vary: Cookie`. ADR-0005 keeps Prenotazione/Calendly product choices; ADR-0013 owns contact delivery; this ADR owns the shared gate shape.

**Rejected:**

- A CMP or site-wide cookie banner (Garante FAQ Q11: any valid first-party method is enough; no analytics to justify a banner).
- One cookie per provider, or grant logic duplicated beside each embed.
- A JS-only consent wall (public pages must work without JavaScript).
- Building Substack/YouTube embed adapters before those surfaces exist (one adapter = hypothetical seam for DOM boot; the gate itself is shared because grant/cookie/return-path already had two call sites).
