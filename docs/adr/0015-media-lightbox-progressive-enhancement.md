# Progressive-enhancement media lightbox

Scheda Portable Text bodies and editorial `pages` need a first-party lightbox with prev/next among images that share a content region. Issue [#83](https://github.com/bbtgnn/spaghettiabc-website/issues/83). We keep stock EmDash SSR image markup and enhance on the client: a shared script finds images inside marked content roots (`data-media-root`), opens a dialog, and navigates only within that root. Thin CSS (and a thin wrap for classes/`data-*`) is enough chrome; no Portable Text component overrides.

**Decision:**

- **SSR:** stock EmDash Portable Text / editorial image markup; pages remain usable without JavaScript.
- **Client:** one progressive-enhancement lightbox (dialog + script); discovery and sibling nav scoped per `data-media-root` content root.
- **Chrome:** simple CSS plus thin wrappers only where classes or `data-*` need a hook — not a SitePortableText / gallery reimplementation.
- **v1 scope:** Portable Text bodies and editorial pages; Scheda hero stage out of scope for this ADR.
- **Learning:** PR [#100](https://github.com/bbtgnn/spaghettiabc-website/pull/100) explored SSR PT overrides; keep it as learning only — do not land that approach here.

**Rejected:**

- SSR Portable Text `image` / `gallery` overrides via `SitePortableText` (and related gallery reimplementation) as in PR #100 — couples lightbox to the PT renderer, duplicates EmDash defaults, harder to keep in sync.
- Third-party lightbox widgets.
- Per-surface duplicate lightbox scripts.
- Grouping by page-wide image set or by CMS gallery block alone (v1 groups = content root).

**Status:** `accepted` (2026-12-17; architecture for #83).
