# GDPR / Italian privacy & cookie compliance — Spaghetti ABC

**Status:** research note (not legal advice; not a policy draft; cannot certify compliance)  
**Scope:** public marketing site (Tour / Libro / Formazione), EN default + `/it/**`, Astro + EmDash, Cloudflare Workers + D1 + R2 in staging/prod  
**Dates:** Round 1 — 2026-12-01; **Round 2 — 2026-12-01** (verified inventory + primary-source deepening)  
**Audience:** Giovanni (tech), Flavia (controller / content), counsel if engaged  
**Action lists:** [`docs/compliance/website-backlog.md`](../compliance/website-backlog.md) (pages, code, infrastructure) and [`docs/compliance/flavia-checklist.md`](../compliance/flavia-checklist.md) (checks, documents, questions). Those supersede §12–§13 as the working plan.  

---

## Round 2 changelog

| Change vs Round 1 | Why |
|---|---|
| **Verified processing inventory** from repo evidence (file:line), not templates alone | A1/A2 codebase sweeps |
| **Per-page-type terminal-access map** | A1 + A2 |
| **Compliance gap scorecard** (Must / Should / Monitor) with scores | B2 criteria + A evidence |
| **Calendly decision memo** grounded in Garante/EDPB + Calendly DPA Exhibit D | B1 + C |
| **Art. 30(5) RoPA** corrected: likely **mandatory**, not “good practice only” for this site class | B2 |
| **CMP not legally mandatory** — first-party consent UI OK ([FAQ Q11](https://www.garanteprivacy.it/faq/cookie)) | B1 |
| **Double opt-in** framed as Garante **proof/accountability** practice, not Art. 130 statute text | B1 |
| **Calendly Cookie Data** = independent controllers per DPA Exhibit D (site cannot rely on scheduling DPA alone) | C |
| **Google BP API ≤30-day content cache** policy flagged vs persistent plugin storage | C |
| **DPF live checks:** Calendly #6050, Cloudflare #5666 Active; SumUp **no DPF listing found** (2026-12-01) | C |
| Implementation backlog ordered for this codebase | Synthesis |
| Blocking questions trimmed to what repo still cannot answer | Synthesis |

**Ephemeral specialist scratch** (superseded by this file): `docs/research/_scratch/b1-cookie-eprivacy.md`, `b2-controller-obligations.md`, `c-vendor-docs.md`.

---

## 1. Executive summary

“Compliant enough” for this site means: (1) bilingual **informativa** covering **verified** processing; (2) **no non-essential terminal access** before valid opt-in where Art. 122 requires it; (3) **Art. 28 DPAs** + transfer tools for Cloudflare, Calendly, Google (as applicable), future ESP; (4) **ops** for DSAR (1 month) and breach (≤72h); (5) newsletter only with Art. 130(2) consent and demonstrable proof (Garante practice → double opt-in).

**Round-2 highest-risk finding (unchanged, now evidence-hardened):** Scheda Tour embeds Calendly with `hide_gdpr_banner=1`, SSR iframe + immediate `widget.js`, **without** a site consent gate — while Calendly states cookies still run when the banner is hidden and recommends delaying load until performance cookies are accepted. Legal policy **paths and seed placeholders** exist at `/privacy-policy`, `/cookies-policy`, and `/terms-of-service` (ADR-0012); **real** Privacy/Cookie notice text is still missing.

Honest limits: research maps requirements and gaps. It cannot certify “100% compliance.” Final legal bases, retention, controller identity, Calendly cookie classification, Google role mapping, and signed DPAs need the **titolare** (with counsel).

**Implementation readiness:** Engineering can start **policy page shells, footer links, locale allowlist, and Calendly architecture spikes** once Flavia/Giovanni pick embed+CMP vs link-only (Q12). **Go-live** remains blocked on controller identity, executed DPAs, live cookie inventory, and counsel-ready notice text.

---

## 2. Round-2 methodology

| ID | Role | Coverage | Agent |
|---|---|---|---|
| **A1** | Website / product reality | Pages, forms, Calendly, Google reviews, layout scripts, locale allowlist, PII points | [A1 site data-flow inventory](05e9079d-c4e5-4581-ba5c-920d7261f6b9) (`explore`) |
| **A2** | Hosting / Workers / config | `wrangler.jsonc`, EmDash bindings, deps, ADRs, processor candidates | [A2 hosting Workers config](4e586f0d-c10d-403e-8293-68e0c281d10e) (`explore`) |
| **B1** | Italian cookie / ePrivacy | Garante 2021 + FAQ, Art. 122 vs embeds, CMP, Art. 130 | [B1 Italian cookie ePrivacy](21570541-4631-4137-b0a8-11af61f8d7a3) (`generalPurpose`) |
| **B2** | Controller obligations (IT SME) | Arts. 12–14, Art. 28, transfers, DPO, RoPA, breach/DSAR, gap criteria | [B2 controller obligations SME](02573f49-c4f7-45c9-b220-67dfe3713bb0) (`generalPurpose`) |
| **C** | Vendor doc verification | Calendly banner/DPA/DPF, Cloudflare cookies/DPA/DPF, Google BP API, SumUp | [C vendor docs verification](dbd0d898-8c1e-4aef-879b-03fca6d3d8a5) (`generalPurpose`) |

**Conflict resolution rules used:** repo evidence > round-1 hypothesis; Garante/EDPB/EUR-Lex > vendor “necessary” labels; vendor docs bind product behaviour claims but do not clear Art. 122.

---

## 3. Applicable legal framework

| Instrument | Why it applies | Primary source |
|---|---|---|
| **GDPR** — Reg. (EU) 2016/679 | Visitors, bookers, newsletter, editors; transparency, bases, rights, processors, transfers, breach | [EUR-Lex](https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng) |
| **ePrivacy Directive** — 2002/58/EC Art. 5(3) | Terminal storage/access → consent unless exception | [EUR-Lex](https://eur-lex.europa.eu/eli/dir/2002/58/oj/eng); [CONSLEG PDF](https://eur-lex.europa.eu/LexUriServ/LexUriServ.do?uri=CONSLEG%3A2002L0058%3A20091219%3AEN%3APDF) |
| **Codice Privacy** — D.Lgs. 196/2003 (as amended) | Art. **122** (cookies/trackers); Art. **130** (email marketing); Art. **2-quinquies** (minors age **14**) | [Garante coordinated PDF](https://www.garanteprivacy.it/documents/10160/0/Codice%20in%20materia%20di%20protezione%20dei%20dati%20personali%20(Testo%20coordinato).pdf/b1787d6b-6bce-07da-a38f-3742e3888c1d); [Normattiva](https://www.normattiva.it/eli/stato/DECRETO_LEGISLATIVO/2003/06/30/196/CONSOLIDATED) |
| **Garante cookie guidelines** — 10 June 2021 | Banner UX, analytics assimilation, walls, by-default | [docweb 9677876](https://www.garanteprivacy.it/home/docweb/-/docweb-display/docweb/9677876/); [FAQ Cookie](https://www.garanteprivacy.it/faq/cookie) |
| **EDPB** | Consent; cookie-banner taskforce; breach; DPF FAQ; controller/processor concepts | [05/2020 consent](https://www.edpb.europa.eu/system/files/documents/files/file1/edpb_guidelines_202005_consent_en.pdf); [Cookie TF 17 Jan 2023](https://www.edpb.europa.eu/system/files/documents/2023-01/edpb_20230118_report_cookie_banner_taskforce_en.pdf); [9/2022 breach](https://www.edpb.europa.eu/system/files/documents/2023-04/edpb_guidelines_202209_personal_data_breach_notification_v2.0_en.pdf); [DPF FAQ v2](https://www.edpb.europa.eu/system/files/2026-04/edpb_dpf_faq-for-businesses_v2_en.pdf); [07/2020 concepts](https://www.edpb.europa.eu/our-work-tools/our-documents/guidelines/guidelines-072020-concepts-controller-and-processor-gdpr_en) |
| **EU–US DPF** | Adequacy for **certified** US orgs | [Decision (EU) 2023/1795](https://eur-lex.europa.eu/eli/dec_impl/2023/1795/oj/eng) |

**Conflict handling:** Prefer Garante 2021 + FAQ and EDPB over blogs. Vendor “strictly necessary” claims are **inputs**, not clearance under Art. 122.

---

## 4. Verified site processing inventory

Legal bases below are **candidates**, not decisions. Retention / entity / signed DPAs still open.

| # | Activity | Evidence | Data (verified / likely) | Purpose | Basis candidates | Recipients | Transfers |
|---|---|---|---|---|---|---|---|
| **A** | Public browsing (SSR) | `src/layouts/base.astro`; Workers via `wrangler.jsonc`, `src/worker.ts` | IP, UA, URL, TLS metadata; **possible** CF edge cookies (**unknown** until Network panel) | Deliver pages, security, cache | Art. 6(1)(f)/(b); ePrivacy exemption **if** strictly necessary | Cloudflare (processor); EmDash stack | US possible; CF DPA + DPF [#5666](https://dataprivacyframework.gov/participant/5666) |
| **B** | EmDash admin `/_emdash/admin` | `DEPLOY.md`; `SESSION` KV `wrangler.jsonc:22-26`; no cookie **names** in repo | Auth sessions, editor IDs, drafts, OAuth secrets (Google plugin) | CMS | Art. 6(1)(b)/(f); session cookies → requested admin service | CF D1/R2/KV; EmDash | Same as hosting |
| **C** | Calendly booking embed | `src/surfaces/tour/scheda/prenotazione/calendly-embed.astro` (`hide_gdpr_banner=1`); `client.ts` (`widget.js`); used from `src/surfaces/tour/scheda/scheda-tour-hero-prenota-split.astro`; ADR-0005 | Name, email, phone, event fields **in Calendly**; payment card data via **Stripe inside Calendly**; Calendly cookies/similar even with banner hidden ([vendor](https://calendly.com/help/calendly-cookie-management-and-banner)); live jars include Stripe + reCAPTCHA; DPA Exhibit D: embed **Cookie Data** = independent controllers | Schedule tour + take payment in Calendly/Stripe | Booking fields: Art. 6(1)(b); **terminal tech: consent unless strictly necessary after explicit request** — pre-click embed **fails** by-default test (B1) | Calendly; Stripe (payment) | Calendly DPF [#6050](https://dataprivacyframework.gov/participant/6050) + SCCs in DPA; Stripe DPF/SCCs via Stripe terms |
| **D** | Google reviews display | SSR `getTourGoogleSocialProof` → public `featured` (`plugins/google-reviews`); `src/integrations/google-reviews/compact-review-rail.astro`; ADR-0008 | Author name, quote, rating, `authorPhotoUri`, Maps URIs; OAuth tokens **admin-only** | Social proof on Tour section | Display: Art. 6(1)(f) candidate + Art. **14** duties; sync: map roles under EDPB 07/2020 | Google (platform); site as republisher | Google infra; Cloud DPA if API processor |
| **E** | Homepage newsletter | `src/surfaces/homepage/sezioni/sezione-newsletter.astro`; `docs/site-structure.md` Newsletter; `src/platform/i18n/ui.ts` “not connected” | Email in DOM only; **no fetch/POST** | Future marketing | Art. 6(1)(a) + Art. **130(2)** when live | Future ESP | TBD |
| **F** | Media R2 / uploads | `astro.config.mjs` R2/`MEDIA`; local `./uploads` | Images (may depict people) | Content | Art. 6(1)(f)/consent/contract per photo | Cloudflare R2 | Same as CF |
| **G** | Contact forms (Modulo contatti) | `src/pages/contact.astro`; `src/surfaces/contact/`; `plugins/contact-form/`; ADR-0013 | Name, email, message, optional topic; IP for rate limit / Turnstile. Enquiries are not stored in D1. The rate limit stores a salted SHA-256 of the IP in D1, with the salt in the same database: pseudonymous personal data, not anonymous. An hourly cron deletes it about an hour after its 15-minute window starts, if cron runs on time; deleted rows stay recoverable through D1 Time Travel (7 or 30 days, by plan) | Reply to enquiry | Art. 6(1)(b) steps prior to contract and/or Art. 6(1)(f) answering unsolicited requests — **counsel to confirm**; retention = mailbox copy until answered/deleted (Flavia practice; counsel to set period) | Cloudflare Email Sending; Flavia inbox (contact-form plugin setting); Turnstile after Consent Gate | CF Email + Turnstile infra; CF DPA |

**Confirmed absences (repo):** GA4/Plausible/Hotjar/pixels; `fonts.googleapis.com` (fonts via `@fontsource` in `theme.css`); counsel-ready privacy/cookie **policy text** (placeholder `pages` at ADR-0012 slugs only); production `document.cookie` / marketing localStorage.

**Not in inventory yet (flag if added):** analytics, ad pixels, chat, A/B tools. Turnstile CAPTCHA is in **G** (Consent Gate purpose `turnstile`).

### 4.1 Round-1 corrections (material)

| Topic | Correction |
|---|---|
| **Art. 30 RoPA** | Art. **30(5)** exempts &lt;250 staff only if processing is occasional, unlikely to risk rights/freedoms, and excludes Art. 9/10. A continuous marketing+booking site with US processors is **likely non-occasional** → treat RoPA as **required** pending counsel. |
| **CMP** | Round 1 implied a CMP; Garante [FAQ Q11](https://www.garanteprivacy.it/faq/cookie): any method producing valid consent is OK — first-party UI suffices. |
| **Double opt-in** | Not in Art. 130 text; Garante treats confirmation email as **state-of-the-art proof** of consent ([docweb 10143278](https://www.garanteprivacy.it/home/docweb/-/docweb-display/docweb/10143278)). |
| **Art. 130(4) soft-spam** | Lex specialis for **similar** email to **existing customers** — do **not** label as Art. 6(1)(f) in policy copy. |
| **Google roles** | Need EDPB 07/2020 + product-terms mapping; “depending on product” is insufficient for counsel. |
| **Google API storage** | BP API policies: content cache **≤30 days** ([API policies](https://developers.google.com/my-business/content/policies)) vs persistent plugin storage — product/legal stance needed. |

---

## 5. Third-party / terminal-access map (by page type)

Domains listed only where they appear in code/seed or are vendor-documented for the loaded tech. **Edge CF cookies** and **full Calendly subresource graph** = Network-panel unknowns.

| Page type | First-party | Likely third-party on view | Terminal storage (repo-evidenced) | PII |
|---|---|---|---|---|
| **Homepage** `/` | HTML/CSS/JS; `/_emdash/api/media/file` if media local; SSR Google proof | Avatar hosts from `authorPhotoUri` (often Google CDN or Unsplash mock); outbound Maps/profile links on click; seed may hotlink Unsplash/Wikimedia/GitHub raw | None in prod (newsletter client-only) | Newsletter email **not sent**; review author names displayed |
| **Catalogo Tour** `/experiences` | Same shell | Same media hosts as content | None | None beyond browsing |
| **Scheda Tour** `/experiences/[slug]` (**booking path**) | Same + Calendly embed | **`calendly.com` iframe**; **`assets.calendly.com/widget.js`**; Calendly cookie/analytics domains (**unknown list**) | Calendly cookies/similar on load (vendor: even if banner hidden) | Booking PII inside Calendly after submit |
| **Libro** `/books/[slug]` | Same | Outbound `buy_url` on click only | None | None on-site |
| **Formazione** `/training` | Same | Content media only | None | No form in `src/` |
| **Admin** `/_emdash/admin` | EmDash UI + APIs | Google OAuth/`mybusiness.googleapis.com` on **sync** (server); not visitor marketing path | Session cookies (**names unknown** in repo); `SESSION` KV | Editor accounts; OAuth secrets |

**Header/footer:** `src/platform/site-chrome/site-chrome.astro` — nav only; **no** privacy/cookie links; no third-party analytics scripts in `src/`.

**EmDashHead / BodyStart / BodyEnd** (`base.astro`): markup from `emdash` package — **not inspectable in this workspace without package sources** → Network/HTML unknown.

---

## 6. Cookie / ePrivacy rules (operational, Italy)

### 6.1 Art. 122

Consent after simplified information, except technical transmission **or** storage/access **strictly necessary** for an ISS **explicitly requested** by the user ([Normattiva Art. 122](https://www.normattiva.it/atto/caricaDettaglioAtto?atto.articolo.numero=122&atto.codiceRedazionale=003G0218&atto.dataPubblicazioneGazzetta=2003-07-29); [9677876](https://www.garanteprivacy.it/home/docweb/-/docweb-display/docweb/9677876/) §5).

**No legitimate interest** to place/read non-exempt cookies ([9677876](https://www.garanteprivacy.it/home/docweb/-/docweb-display/docweb/9677876/) §5; EDPB Cookie TF).

Fingerprinting / similar tech covered ([FAQ Q2](https://www.garanteprivacy.it/faq/cookie)).

### 6.2 Banner / consent UX (if any non-technical tracker)

- Privacy by default: **no** non-technical trackers on first access ([FAQ Q7](https://www.garanteprivacy.it/faq/cookie))  
- Accept all + link to granular choices; **X closes = refuse** (defaults / technical only); refuse as easy as accept ([FAQ Q7–Q8](https://www.garanteprivacy.it/faq/cookie))  
- **Scroll ≠ consent** ([FAQ Q13](https://www.garanteprivacy.it/faq/cookie))  
- Cookie wall illicit unless **equivalent** service without tracking consent ([FAQ Q14](https://www.garanteprivacy.it/faq/cookie))  
- Re-prompt: material change / unknown prior choice / **≥6 months** ([FAQ Q10](https://www.garanteprivacy.it/faq/cookie))  
- **CMP not mandatory** ([FAQ Q11](https://www.garanteprivacy.it/faq/cookie))  
- Technical-only → disclosure in policy, no profiling banner ([FAQ Q12](https://www.garanteprivacy.it/faq/cookie))

### 6.3 Third-party embeds

Publisher must not defeat by-default by loading non-essential third-party tech before choice; extended notice needs **updated links** to third-party notices/tools ([FAQ Q16](https://www.garanteprivacy.it/faq/cookie); [provv. 229/2014](https://www.garanteprivacy.it/home/docweb/-/docweb-display/docweb/3118884)). WP29 Opinion 04/2012: third-party plug-in cookies usually **not** “strictly necessary” for the publisher’s requested service ([wp194](https://ec.europa.eu/justice/article-29/documentation/opinion-recommendation/files/2012/wp194_en.pdf) §§4.3, 4.5–4.6).

**Calendly before user clicks to book:** operational conclusion — Art. 122 “explicitly requested” exemption **does not** cover marketing-page embed load (B1). Stronger after clear “Book” action **and** only for cookies strictly necessary for that step — still needs cookie-by-cookie analysis.

### 6.4 Newsletter / Art. 130

- Cold newsletter → **Art. 130(2)** prior consent  
- Soft-spam **Art. 130(4)** only for email collected in a **sale** context, **similar** products, with opt-out — not cold signup  
- Double opt-in: Garante enforcement / Arts. 7 & 24 proof ([10143278](https://www.garanteprivacy.it/home/docweb/-/docweb-display/docweb/10143278); [10191282](https://www.garanteprivacy.it/home/docweb/-/docweb-display/docweb/10191282))

---

## 7. Privacy notice checklist (Arts. 12–14) — bilingual EN/IT

**Art. 12:** clear, accessible; **full EN + IT**.  
**Art. 13 at collection:** controller identity/contacts; DPO if any; purposes + bases; LI statement if used; recipients; transfers + safeguards + copy mechanism; retention; rights; withdraw consent; complaint to **Garante**; obligatory fields; Art. 22 if any.  
**Art. 14:** Google review republication (categories, source, timing ≤1 month / first disclosure).  
**Cookie extended notice:** taxonomy + third-party links ([FAQ Q15–Q16](https://www.garanteprivacy.it/faq/cookie)).  
**Placement:** footer every page; banner → extended; forms/booking adjacency; separate admin/staff note.  
**Locale:** update the Public route map in `src/platform/public-routes.ts` + `npm run sync:locale-pages`.

Controller fields Flavia must supply: legal name, address, CF/P.IVA, privacy email/PEC, DPO yes/no, processors, retention schedule.

---

## 8. Processor / transfer matrix

| Vendor | Role (working) | Must-have | Evidence / docs | DPF (checked 2026-12-01) |
|---|---|---|---|---|
| **Cloudflare** | Processor | Customer DPA (Self-Serve incorporates DPA); disclose **actual** edge cookies; sub-processors | `wrangler.jsonc`; [Customer DPA](https://www.cloudflare.com/cloudflare-customer-dpa/); [cookies](https://developers.cloudflare.com/fundamentals/reference/policies-compliances/cloudflare-cookies/) | [#5666 Active](https://dataprivacyframework.gov/participant/5666) (recert ~2027-09-15) |
| **Calendly** | Processor for scheduling Personal Data; **independent controllers** for embed Cookie Data (Exhibit D) | Accepted DPA; **do not** hide banner without site consent + delayed load; link Calendly notices | ADR-0005; embed code; [DPA](https://calendly.com/legal/data-processing-addendum); [banner help](https://calendly.com/help/calendly-cookie-management-and-banner) | [#6050 Active](https://dataprivacyframework.gov/participant/6050) (recert ~2027-10-06) |
| **Google** (Business Profile) | Platform controller of reviews; site controller of curation; API sync roles via EDPB 07/2020 + terms | Cloud/product DPA if processor; Art. 14 transparency; avatar CDN risk; **≤30-day** API content policy vs storage | ADR-0008; plugin; [API policies](https://developers.google.com/my-business/content/policies); [Cloud DPA](https://cloud.google.com/terms/data-processing-addendum) | Per Google entity / agreement |
| **Future ESP** | Processor | DPA; double opt-in + suppression; Art. 130(2) | Newsletter inert today | TBD |
| **Stripe** (via Calendly payments) | Payment processor / often independent controller for card data; loaded by Calendly embed | Disclose in privacy + cookie notice; confirm Stripe account + DPA/terms accepted; consent gate covers Stripe scripts/cookies | Live DevTools jars `js.stripe.com`, `m.stripe.network`; ADR-0005 | Check [Stripe DPF](https://dataprivacyframework.gov/) / Stripe privacy + DPA for the linked account |
| **SumUp** | **Not used** (superseded) | — | Earlier ADR draft; corrected 2026-12-01 | — |

**EDPB:** DPF **does not replace** Art. 28 DPA ([DPF FAQ §3.3](https://www.edpb.europa.eu/system/files/2026-04/edpb_dpf_faq-for-businesses_v2_en.pdf)).

---

## 9. Data subject rights, DPO, minors

| Topic | Rule | Source |
|---|---|---|
| Rights | Arts. 15–22; withdraw Art. 7(3) | GDPR |
| DSAR timing | **1 month** (+2 complex, notify in first month) | Art. 12(3) |
| Breach → Garante | ≤**72h** after aware if risk | Art. 33; [EDPB 9/2022](https://www.edpb.europa.eu/system/files/documents/2023-04/edpb_guidelines_202209_personal_data_breach_notification_v2.0_en.pdf) |
| Breach → individuals | If **high risk** | Art. 34 |
| **DPO** | Not typical for this SME class; **opportuna**; mandatory only Art. 37(1)(b)/(c) | [Garante FAQ RPD Q3–Q4](https://www.garanteprivacy.it/faq-sul-responsabile-della-protezione-dei-dati-rpd-in-ambito-privato) |
| **RoPA** | Likely **required** (non-occasional) — Art. 30(5) analysis | Art. 30 GDPR |
| **Minors** | IT ISS consent age **14**; parental below | Art. 8 GDPR; Art. 2-quinquies Codice |

---

## 10. Compliance gap scorecard

**Scale:** 0 = missing/wrong; 1 = partial / docs-only; 2 = implemented + production-evidenced.  
**Suggested go-live bar:** no **0** on G1, G4, G5, G6, G7; G8–G10 at least **1** with named owners.

| ID | Priority | Criterion | Score | Legal hook | Repo / ops evidence |
|---|---|---|---|---|---|
| G1 | **Must** | Bilingual Art. 13 notice matching live processing | **0** | Arts. 12–13 | `pages` seed placeholders at `/privacy-policy`, `/cookies-policy`, `/terms-of-service` (EN/IT; ADR-0012 + `LEGAL_PAGE_SLUGS` / `legalPagePath`) — **no** counsel-ready Art. 13 body yet |
| G2 | Should | Art. 14 for review republication | **0** | Art. 14 | Reviews shown; no notice |
| G3 | **Must** (if non-tech trackers) | Extended cookie notice + third-party links | **0** | FAQ Q15–Q16 | Placeholder `pages` slug `/cookies-policy` (ADR-0012); no extended cookie notice body |
| G4 | **Must** | No non-exempt trackers before consent | **0** | Art. 122; FAQ Q7 | Calendly loads on Scheda Tour without gate |
| G5 | **Must** | Calendly gated **or** outbound-only + fallback | **0** | Art. 122; Calendly help + Exhibit D | `hide_gdpr_banner=1` + immediate iframe/`widget.js` |
| G6 | **Must** | Executed Art. 28 DPAs + vendor register | **0–1** | Art. 28 | CF Self-Serve may incorporate DPA by terms — **confirm account**; Calendly/Google acceptance **unknown** |
| G7 | **Must** | Transfer disclosures + DPF verification log | **0** | Art. 13(1)(f); DPF FAQ | DPF IDs known in research; not disclosed on site; no annual log |
| G8 | **Must** | RoPA for activities A–G | **0** | Art. 30 | Not in repo |
| G9 | **Must** | DSAR runbook ≤1 month | **0** | Art. 12(3) | Owner unknown |
| G10 | **Must** | Breach runbook ≤72h | **0** | Art. 33 | Owner unknown |
| G11 | Monitor → Must before ESP | Newsletter Art. 130(2) + proof | **2*** | Art. 130 | *Safe while inert*; becomes **0** if ESP ships without consent UX |
| G12 | Monitor | Minor ISS plan if under-14 targeted | **1** | Art. 8; 2-quinquies | Unknown audience intent |
| — | Should | Footer policy links | **0** | Art. 12 accessibility | Header/nav only |
| — | Should | Prefer first-party/cached review avatars | **1** | minimise third-party requests | Hotlink `authorPhotoUri` |
| — | Monitor | Google API ≤30-day storage vs plugin | **0** | BP API policies | Persistent `StoredReview` |
| — | Monitor | Live CF cookie inventory | **0** | Art. 122 disclosure | Not in `wrangler.jsonc` |

**Positives:** SSR core content without JS; Google reviews not a client Maps widget; newsletter not transmitting; self-hosted fonts; no analytics deps in `package.json`.

---

## 11. Calendly decision memo

### Facts

| Fact | Source |
|---|---|
| Scheda Tour embeds Calendly in booking column; payment via Stripe inside Calendly | ADR-0005 |
| SSR `<iframe>` + client `widget.js` enhancement | `src/surfaces/tour/scheda/prenotazione/calendly-embed.astro`, `client.ts` |
| `hide_gdpr_banner=1` only on post-consent embed URL (Consent Gate) | `src/surfaces/tour/scheda/prenotazione/calendly-embed.astro` |
| Vendor: cookies still used if banner hidden; **wait to load until performance cookies accepted** | [Calendly Help](https://calendly.com/help/calendly-cookie-management-and-banner) |
| DPA: scheduling PD = processor; **Exhibit D Cookie Data = independent controllers** | [Calendly DPA](https://calendly.com/legal/data-processing-addendum) |
| Art. 122 / Garante: by-default; third-party plug-ins usually need prior consent | [9677876](https://www.garanteprivacy.it/home/docweb/-/docweb-display/docweb/9677876/); [wp194](https://ec.europa.eu/justice/article-29/documentation/opinion-recommendation/files/2012/wp194_en.pdf) |

### Options

| Option | Legal / compliance | UX | Engineering |
|---|---|---|---|
| **A — Embed + first-party consent UI + gated load + link fallback** | Aligns with Garante by-default, FAQ Q16, Calendly vendor advice, Exhibit D. `hide_gdpr_banner` only if site consent covers Calendly performance cookies **before** load. Gating **only** the embed (site still usable) ≠ illicit full-site wall ([FAQ Q14](https://www.garanteprivacy.it/faq/cookie)). | Keeps in-column booking after accept; refuse/no-JS → plain Calendly URL (Calendly shows **its** banner on its domain) | Consent record (technical cookie OK); delay iframe/`widget.js`; SSR fallback link; revisit preferences |
| **B — Outbound link only (no embed)** | Lowest publisher terminal risk on first paint; still disclose Calendly as recipient/processor in informativa | Leaves site for booking; may lose embed UX that won ADR-0005 bake-off | Remove/replace embed; update ADR-0005 |
| **Hybrid** | Link by default; embed only after opt-in | Compromise | Same gates as A |

**Product decision (2026-12-01):** **A — embed + consent UI.** Document as an **ADR-0005 follow-up**. **Current code** (`hide_gdpr_banner=1` + immediate load) still matches neither A nor B until the gate ships.

---

## 12. Implementation backlog (codebase-ordered)

### Must before public marketing go-live

1. **Human decisions** §13 (entity, Calendly A/B/Hybrid, analytics plans).  
2. **Bilingual Privacy (+ Cookie) pages** — ADR-0012 paths and seed placeholders wired; ship counsel-ready bodies in `pages` (no new Astro files unless D4 picks hard-coded pages).  
3. **Footer links** EN/IT on shared layout (`base` / footer component — create if missing).  
4. **Calendly remediation** (A/Hybrid/B) + ADR-0005 note; remove unsafe `hide_gdpr_banner` unless gated.  
5. **Live cookie/tracker inventory** on staging/prod (CF products, Calendly, EmDashHead, avatar hosts).  
6. **Execute / confirm DPAs** (Cloudflare, Calendly; Google Cloud/BP terms; SumUp awareness). Log DPF IDs + review dates.  
7. **RoPA** one-pager activities A–G (Art. 30).  
8. **DSAR + breach runbooks** (owners, 1 month / 72h).  
9. **Do not enable** ESP, analytics, or ad pixels until consent + Art. 130 UX ships.

### Should shortly after

1. Preference centre / revisit cookie choices.  
2. Newsletter: unchecked consent, notice link, double opt-in, ESP DPA, suppression — schema fields with correct `translatable` if stored in EmDash.  
3. Cache review avatars first-party (cut Google CDN on homepage).  
4. Resolve Google API **≤30-day** storage vs plugin retention with counsel/product.  
5. Re-scan third parties ≥6 months / on vendor change.  
6. Reassess DPO if monitoring/mailing scale grows.

### Engineering constraints

- Public pages work **without JS** → consent UI must degrade to **links**, not a JS-only wall.  
- No other UI frameworks; React islands only if real client state needed.  
- Schema/public URL changes → ADR + `schema:check` / locale sync per AGENTS.md.

### What counsel must still sign

Final policy text and bases; Calendly cookie classification; Google Art. 14 / roles; Art. 30(5)/DPIA triggers; TIAs if needed. **Research ≠ certification** (Arts. 5(2), 24 GDPR).

---

## 13. Blocking questions for Flavia / Giovanni

### Decisions logged (2026-12-01)

| # | Status | Answer |
|---|---|---|
| 1 | **Pending** | Legal entity — will provide later |
| 2 | **Pending** | Privacy contact email / PEC — will provide later |
| 3 | **Answered** | **No DPO** (optional; not appointing) |
| 4 | **Answered** | Minors may visit; **no sensitive content**; **target customers 18+** |
| 5 | **Answered (intent)** | Newsletter ESP → **Substack** when wired. Creator = controller; Substack = processor for subscriber list ([Publisher Agreement / DPA Annex 1](https://substack.com/pa)). US transfers via DPF + SCCs per Substack docs. Gate form until consent + double opt-in + notice naming Substack |
| 6 | **Answered** | **No** site analytics, ads, or chat |
| 7 | **Pending (ops)** | How-to documented in chat; confirm live zone products in CF dashboard |
| 8 | **Partially answered** | Live capture 2026-12-01 (see §13.1). Still confirm **DPA accepted** in Calendly account |
| 9 | **Answered** | Tour **payment = Stripe inside Calendly embed** (not SumUp / not a separate payment link). Disclose Stripe in privacy, cookies, and Terms of booking; DPA/account confirmation still needed. Books use outbound `buy_url` (Amazon): plain links OK; affiliate disclosure if applicable |
| 10 | **Draft from platforms** | See §13.2 — Flavia confirms or adjusts |
| 11 | **Pending** | Name DSAR + breach owner (Flavia recommended; Giovanni tech backup). Calendly booking PII: Flavia is **controller**; Calendly **processor** for scheduling data — controller still accountable for choosing/overseeing processor (Arts. 28, 24). Cookie data: Calendly often **independent controller** (DPA Exhibit D) |
| 12 | **Decided** | **A — embed + consent UI** |

### 13.1 Live Calendly cookie / tracker capture (2026-12-01)

Opened booking URL / Scheda Tour embed with `hide_gdpr_banner=1`.

**DevTools → Application → Cookies domain jars (user screenshot, tour page):**  
`http://localhost:4321` · `https://calendly.com` · `https://js.stripe.com` · `https://m.stripe.network` · `https://www.recaptcha.net`  

Stripe + reCAPTCHA are **not** first-party Spaghetti ABC integrations — Calendly’s embed pulls them (payments / bot protection on Calendly’s side). Same rule as Calendly: they only appear after the embed loads → **gate the embed**.

**Readable `document.cookie` on calendly.com (direct open):** `cal_anonymous_id`, `ajs_anonymous_id`, `__stripe_mid`, `__stripe_sid`, `_dd_s`.  
**Additional third-party hosts (resource timing on Calendly page):** `cdn.segment.io`, `www.google-analytics.com`, `www.googletagmanager.com`, `connect.facebook.net`, `cdn.sprig.com`, `js.appboycdn.com` (Braze), `api.sprig.com`, `notifier-configs.airbrake.io`, `accounts.google.com`, `dfp.calendly.com`, `www.gstatic.com`, `assets.calendly.com`.  
Some of those may set cookies under domains not listed in the Cookies sidebar until they fire, or only as non-cookie storage — click each jar in Application for names; also check **Local Storage** under the same origins.

**Parent `localhost` jar:** may include unrelated leftovers from other local apps (`_pk_id…`, `PARAGLIDE_LOCALE`) — ignore for production inventory.  
**Implication:** Cookie policy must list **Calendly and its subprocessors** (at least Stripe, Google reCAPTCHA; plus analytics/marketing hosts Calendly loads). Consent gate before iframe/`widget.js` remains mandatory for option A. Re-check on **production** hostname (Cloudflare `__cf*` jars may appear only there).

### 13.2 Retention draft (platform-informed; confirm)

| Data | Suggested criterion | Platform fact |
|---|---|---|
| **Calendly invitee / booking** | Keep while needed to run the tour + handle disputes; e.g. **12–24 months after event date**, then delete via Calendly Security → Data tools ([delete help](https://calendly.com/help/how-to-delete-personal-data-in-calendly)). If you later invoice, align with Italian bookkeeping (often **10 years** for accounting docs — ask accountant) | Calendly publishes no fixed default; retains “as reasonably necessary…” ([Privacy Notice](https://calendly.com/legal/privacy-notice)); deletion ≤7 days after you request |
| **Substack subscribers** | While subscribed; after unsubscribe keep only suppression as needed | Creator controls list; Substack DPA: delete/return on Publisher Agreement end ([PA](https://substack.com/pa)) |
| **Cloudflare Workers Logs** | Auto-expire **3 days** (Free) / **7 days** (Paid) | [Workers Logs limits](https://developers.cloudflare.com/workers/observability/logs/workers-logs/) |
| **D1 CMS content / PII in DB** | While published or account active; define admin account lifecycle | App-owned; no CF auto-delete |
| **R2 media** | While used on site (+ backups you keep) | Objects until you delete / lifecycle rules |
| **Google reviews plugin copy** | While displayed; revisit Google BP API **≤30-day** cache rule vs persistent store | Product/counsel |
| **Amazon** | No visitor PII stored by you for a plain outbound click | Amazon is separate controller on their site |

### Still need from humans

1. Legal entity (name, address, CF/P.IVA)  
2. Privacy contact email / PEC  
7. Screenshot / note of CF Security settings for the production zone  
8. Confirm Calendly DPA accepted in account  
10. Confirm or edit §13.2 durations (esp. bookings + any invoicing)  
11. Named DSAR + breach owner (+ backup)

---

## 14. Source bibliography

### EU / primary law

- [Regulation (EU) 2016/679 (GDPR)](https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng)  
- [Directive 2002/58/EC (ePrivacy)](https://eur-lex.europa.eu/eli/dir/2002/58/oj/eng)  
- [CONSLEG consolidated ePrivacy PDF](https://eur-lex.europa.eu/LexUriServ/LexUriServ.do?uri=CONSLEG%3A2002L0058%3A20091219%3AEN%3APDF)  
- [Commission Implementing Decision (EU) 2023/1795 — EU–US DPF](https://eur-lex.europa.eu/eli/dec_impl/2023/1795/oj/eng)  

### Italy / Garante

- [D.Lgs. 196/2003 coordinated — Garante PDF](https://www.garanteprivacy.it/documents/10160/0/Codice%20in%20materia%20di%20protezione%20dei%20dati%20personali%20(Testo%20coordinato).pdf/b1787d6b-6bce-07da-a38f-3742e3888c1d)  
- [Normattiva — D.Lgs. 196/2003](https://www.normattiva.it/eli/stato/DECRETO_LEGISLATIVO/2003/06/30/196/CONSOLIDATED)  
- [Normattiva Art. 122 detail](https://www.normattiva.it/atto/caricaDettaglioAtto?atto.articolo.numero=122&atto.codiceRedazionale=003G0218&atto.dataPubblicazioneGazzetta=2003-07-29)  
- [Cookie guidelines 10 June 2021 — docweb 9677876](https://www.garanteprivacy.it/home/docweb/-/docweb-display/docweb/9677876/)  
- [FAQ Cookie](https://www.garanteprivacy.it/faq/cookie)  
- [Provv. 229/2014 — docweb 3118884](https://www.garanteprivacy.it/home/docweb/-/docweb-display/docweb/3118884)  
- [FAQ RPD ambito privato](https://www.garanteprivacy.it/faq-sul-responsabile-della-protezione-dei-dati-rpd-in-ambito-privato)  
- [Tema Minori](https://www.garanteprivacy.it/temi/minori)  
- [Provv. 4 June 2025 — 10143278](https://www.garanteprivacy.it/home/docweb/-/docweb-display/docweb/10143278)  
- [Provv. 25 Sept 2025 — 10191282](https://www.garanteprivacy.it/home/docweb/-/docweb-display/docweb/10191282)  
- [Art. 130 Gazzetta](https://www.gazzettaufficiale.it/atto/serie_generale/caricaArticolo?art.codiceRedazionale=003G0218&art.dataPubblicazioneGazzetta=2003-07-29&art.flagTipoArticolo=0&art.idArticolo=130&art.idGruppo=40&art.idSottoArticolo=1&art.idSottoArticolo1=10&art.progressivo=0&art.versione=1)  

### EDPB / WP29

- [EDPB Guidelines 05/2020 — consent](https://www.edpb.europa.eu/system/files/documents/files/file1/edpb_guidelines_202005_consent_en.pdf)  
- [EDPB Cookie Banner Taskforce — 17 Jan 2023](https://www.edpb.europa.eu/system/files/documents/2023-01/edpb_20230118_report_cookie_banner_taskforce_en.pdf)  
- [EDPB Guidelines 9/2022 — breach](https://www.edpb.europa.eu/system/files/documents/2023-04/edpb_guidelines_202209_personal_data_breach_notification_v2.0_en.pdf)  
- [EDPB Guidelines 07/2020 — controller/processor](https://www.edpb.europa.eu/our-work-tools/our-documents/guidelines/guidelines-072020-concepts-controller-and-processor-gdpr_en)  
- [EDPB DPF FAQ for businesses v2](https://www.edpb.europa.eu/system/files/2026-04/edpb_dpf_faq-for-businesses_v2_en.pdf)  
- [WP29 Opinion 04/2012 (wp194) — cookie consent exemption](https://ec.europa.eu/justice/article-29/documentation/opinion-recommendation/files/2012/wp194_en.pdf)  
- [WP29 WP243 — DPO](https://ec.europa.eu/information_society/newsroom/image/document/2016-51/wp243_en_40855.pdf)  

### Vendors (supporting, not law)

- [Calendly — cookie management and banner](https://calendly.com/help/calendly-cookie-management-and-banner)  
- [Calendly — customize embed](https://calendly.com/help/how-to-customize-your-embed)  
- [Calendly DPA](https://calendly.com/legal/data-processing-addendum)  
- [Calendly Privacy](https://calendly.com/privacy)  
- [Calendly DPF #6050](https://dataprivacyframework.gov/participant/6050)  
- [Cloudflare cookies](https://developers.cloudflare.com/fundamentals/reference/policies-compliances/cloudflare-cookies/)  
- [Cloudflare Customer DPA](https://www.cloudflare.com/cloudflare-customer-dpa/)  
- [Cloudflare DPF #5666](https://dataprivacyframework.gov/participant/5666)  
- [Google BP reviews resource](https://developers.google.com/my-business/reference/rest/v4/accounts.locations.reviews)  
- [Google BP API policies (≤30-day storage)](https://developers.google.com/my-business/content/policies)  
- [Google Cloud DPA](https://cloud.google.com/terms/data-processing-addendum)  
- [SumUp Privacy](https://www.sumup.com/en-ie/privacy/)  
- [SumUp DPA (IE)](https://assets.ctfassets.net/txhaodyqr481/4QfHOaQsRAc6VXK5rTrMXs/f4ab11bfef0b759efdc6fdad722fcc63/en-IE_terms-dpa.pdf)  

### Repo ground truth

- `src/surfaces/tour/scheda/prenotazione/calendly-embed.astro`, `client.ts`  
- `src/surfaces/homepage/sezioni/sezione-newsletter.astro` (newsletter inert)  
- `plugins/google-reviews/**`, `src/integrations/google-reviews/tour-google-social-proof.ts`, `src/integrations/google-reviews/compact-review-rail.astro`  
- `wrangler.jsonc`, `astro.config.mjs`, `src/worker.ts`, `src/layouts/base.astro`  
- `src/platform/public-routes.ts` (locale page allowlist)  
- `docs/adr/0005-prenotazione-calendly.md`, `0008-google-reviews-plugin.md`, `0009-node-dev-workers-prod.md`  
- `docs/site-structure.md`  

---

*End of research note (Rounds 1+2). Next step is product decisions on §13, then policies + Calendly consent architecture — not more inventory research unless Network-panel capture or counsel questions reopen a strand.*
