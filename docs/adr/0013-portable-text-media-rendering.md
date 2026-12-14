# Portable Text media rendering and site lightbox

Scheda Tour and editorial surfaces need inline Portable Text images and CMS galleries to share the same rounded frame and a first-party lightbox with sibling navigation. EmDash already renders PT image blocks via Astro component overrides; the admin schema does not need new block types or lightbox settings.

**Decision:** override Portable Text `image` and `gallery` rendering through `SitePortableText` (`components.type.image` / `gallery`) and mount one shared lightbox in Base layout. Triggers use `data-media-lightbox-*` attributes; progressive enhancement keeps images visible and linked without JavaScript. PT `gallery` stays a grid (sibling lightbox nav only); stage arrows remain Scheda-hero-only.

**Rejected:** Portable Text custom blocks as a page composer (see ADR-0010); third-party lightbox widgets; per-surface duplicate lightbox scripts; turning PT `gallery` into a carousel stage.

**Consequences:** new PT images and galleries pick up site chrome automatically wherever `SitePortableText` is used. Hero gallery, PT `gallery`, and `editorial_gallery` each register their own lightbox group at the call site.

**Status:** accepted