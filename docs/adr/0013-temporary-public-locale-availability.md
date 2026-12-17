# Temporary public locale availability

ADR [0007](0007-bilingual-site.md) keeps the site bilingual in EmDash (EN + IT, paired entries, `/it/` prefix). We sometimes need the **public** site to expose fewer locales without undoing that model — e.g. hide Italian for a while while Flavia still edits IT in admin ([#97](https://github.com/bbtgnn/spaghettiabc-website/issues/97)).

**Status:** proposed (Chiara authorized proceed-in-parallel on 2026-12-14; awaiting Giovanni accept/amend)

**Decision:**

- **Public locale availability** is separate from CMS/Astro locale membership: a single public allowlist (`PUBLIC_LOCALES` in `src/platform/public-locale-availability/`) decides what visitors get (routes, switcher, SEO). Admin and seed stay EN+IT.
- When a locale is not public, do not serve its content on the public site. Requests under that locale’s prefix (today `/it/...`) **302** to the English equivalent using the ADR 0007 switcher rule inverted: **paired EN entry if known, else EN home `/`**. Prefer 302 while the hide is temporary (not 301). **Middleware** owns that redirect for every non-public locale path (layouts cannot `Astro.redirect()` under HTML streaming).
- With only one public locale, the language switcher is omitted entirely from Site Chrome (no EN/IT navbar controls). Middleware rewrites EmDash `/sitemap.xml` and `/sitemap-*.xml` bodies through the same allowlist (no IT `<loc>` / `hreflang="it"`). Head stays stock `EmDashHead` for now (IT hreflang in HTML is acceptable until a later pass).
- Keep generating `it/` page mirrors; the allowlist + middleware gate hide them. Re-enable by putting `it` back on the allowlist in a dedicated change — do not delete Italian content to hide it.

**Rejected:**

- Removing `it` from Astro `i18n.locales`, CMS locales, or seed as the hide mechanism (couples public hide to the bilingual model).
- Emptying only the locale page allowlist / stopping `it/` sync as the hide (incomplete; switcher and fixed mirrors still leak IT).
- Naive `/it` prefix strip for redirects (independent per-locale slugs → wrong EN URLs / 404s).
- 404 for all `/it/...` (breaks bookmarks and inbound links without a clear equivalent).
- Redirect from Base/layouts (Astro HTML streaming forbids it; middleware is the sole gate).
- Scattered one-off patches (hide switcher only, noindex IT, etc.) instead of one public allowlist.
