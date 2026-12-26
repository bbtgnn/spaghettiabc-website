# Architecture decision records

Decisions behind the shape of the site and the CMS, in the short form: record _that_ a decision was made and _why_. The current shape lives in the code, mapped by [`docs/site-structure.md`](../site-structure.md); domain terms are in [`GLOSSARY.md`](../../GLOSSARY.md).

## Template

```md
# {Short title of the decision}

{1–3 sentences: context, decision, why.}
```

An ADR may be a single paragraph. Add a section only when it earns its place:

- **Decision** when the context paragraph needs the choice stated on its own
- **Rejected** when the alternatives are worth remembering, so nobody proposes them again
- **Consequences** when a non-obvious downstream effect needs calling out
- **Status** (`proposed` | `accepted` | `superseded by ADR-NNNN`) when a decision is revisited

When a decision changes, rewrite the ADR to the current decision and link the ADR that changed it. Keep no "Later:" history blocks; git holds the history.

## Numbering

Filenames are `NNNN-slug.md`. Scan this directory for the highest `NNNN` and increment by one.

## When to add an ADR

All three must hold:

1. **Hard to reverse**: changing it later has a meaningful cost.
2. **Surprising without context**: a future reader will wonder why the code looks this way.
3. **Real trade-off**: there were genuine alternatives, picked for stated reasons.

Keep the choice, the boundary, the reason, and the rejected alternatives that matter. Leave field inventories, file paths, and task lists to the code, and runbooks to [`docs/deploy/`](../deploy/README.md).

## Index

- [0001 — Single-entry collections](0001-single-entry-collections.md)
- [0002 — Libro is presented through its Edizioni](0002-libro-edizioni.md)
- [0003 — Formazione is one landing](0003-formazione-landing.md) (partly superseded by 0010)
- [0004 — Social proof lives on the homepage](0004-homepage-social-proof.md)
- [0005 — Prenotazione via an embedded Calendly](0005-prenotazione-calendly.md)
- [0006 — Form headings are marker fields](0006-form-headings.md)
- [0007 — Bilingual site on EmDash locales](0007-bilingual-site.md) (temporarily EN-only per 0016)
- [0008 — Recensioni Google via Business Profile plugin](0008-google-reviews-plugin.md) (superseded by 0019)
- [0009 — Node for local dev, Workers for production](0009-node-dev-workers-prod.md)
- [0010 — Composable Pages live in a `pages` collection](0010-pages-blocks-composer.md)
- [0011 — Shared Consent Gate for third-party embeds](0011-consent-gate.md)
- [0012 — Legal pages are `pages` entries at fixed public slugs](0012-legal-pages.md)
- [0013 — Contact enquiries via Modulo contatti and Cloudflare Email Sending](0013-contact-form-email.md)
- [0014 — Experience rename phase 1 — language first, catalog under `/experiences`](0014-experience-rename-phase-one-urls.md) (`accepted`, [#99](https://github.com/bbtgnn/spaghettiabc-website/issues/99))
- [0015 — Progressive-enhancement media lightbox](0015-media-lightbox-progressive-enhancement.md) (`accepted`, [#83](https://github.com/bbtgnn/spaghettiabc-website/issues/83))
- [0016 — Temporary EN-only site](0016-temporary-en-only-site.md) (`accepted`, [#97](https://github.com/spaghettiabc/website/issues/97))
- [0017 — Hosting environments are config; storage is created once, by hand](0017-hosting-environments.md) (`accepted`, [#119](https://github.com/spaghettiabc/website/issues/119))
- [0018 — The seed is split into schema, real content, and demo data](0018-seed-split.md)
- [0019 — Recensioni Google are entered by hand](0019-manual-google-reviews.md) (`accepted`)
