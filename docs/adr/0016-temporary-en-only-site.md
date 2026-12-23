# Temporary EN-only site

The site is not in production yet, and Italian is not ready to ship ([#97](https://github.com/spaghettiabc/website/issues/97)). Until it is, Astro `i18n.locales` is `["en"]`, Italian CMS rows are deleted, and field `translatable` flags stay as they are so restoring the bilingual model in [ADR 0007](0007-bilingual-site.md) is a locale-list and content problem.

**Decision:**

- EmDash locale membership follows Astro i18n. A single locale turns i18n off: no `/it/` routes, no admin Translations panel, no language switcher, single-locale sitemap.
- Seed and databases keep English content only. `/it/...` returns 404.
- `translatable` / `translatable: false` stays on every field. Re-enable Italian by restoring `locales: ["en","it"]`, reseeding or translating in admin, and re-running locale page sync.
- Unused Italian chrome strings may remain in the UI dictionary.

**Rejected:**

- Hiding Italian on the public site while the CMS stays bilingual (`PUBLIC_LOCALES`, 302 pairing, sitemap rewrites). That was [#101](https://github.com/spaghettiabc/website/pull/101); it never landed.
- Flattening the schema by setting every field `translatable: false`.
- Redirecting `/it/...` to English while the site is still pre-production.
