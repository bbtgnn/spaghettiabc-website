# Legal pages are `pages` entries at fixed public slugs

Privacy, Cookie, and Terms of booking need stable public URLs that Flavia and counsel can edit without a deploy, and that callers (footer, booking notice, newsletter) must not invent.

**Decision:** ship them as `pages` entries at `/privacy-policy`, `/cookies-policy`, and `/terms-of-service` (EN/IT via existing `[slug].astro`), owned by the Public route map as named slugs + `legalPagePath` — same pattern as Formazione / `trainingPath`. Hard-coded Astro policy pages only if counsel later requires a frozen layout.

**Rejected:** short `/privacy` `/cookies` `/terms` slugs (too easy to collide with casual CMS pages and too opaque once linked); hard-coded Astro legal routes by default; scattering policy URL strings in Site Chrome; putting those slugs in `RESERVED_ROOT_SEGMENTS` (that set blocks the catch-all that must serve them).

**Status:** accepted. Their first text is pushed from `seed/content/pages/` ([ADR-0018](0018-seed-split.md)).
