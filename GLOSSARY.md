# Spaghetti ABC

Dominio del sito di Flavia: tour e contenuti editoriali presentati tramite EmDash.

## Language

**Locale**:
Lingua del sito (inglese o italiano) in cui si legge una pagina, con le sue traduzioni dei contenuti e dell’interfaccia. Default pubblico: inglese.
_Avoid_: confondere con la lingua parlata di un Tour

**Public route map**:
The single module (`src/platform/public-routes.ts`) that owns how EmDash collections become public paths, which root segments are reserved, which root pages are mirrored under `/it/`, and the `urlPattern` values seed must match. Callers use its path helpers (`toursCatalogPath`, `tourEntryPath`, `bookEntryPath`, `trainingPath`, `legalPagePath`, `contentPublicPath`, `entrySlug`) instead of hardcoding `/tours`/`/books`/`/training`/`/privacy-policy` or re-normalizing slugs. Fixed `pages` slugs for Formazione and legal policies live here too (`TRAINING_PAGE_SLUG`, `LEGAL_PAGE_SLUGS`).
_Avoid_: scattering collection→path switches, reserved-slug sets, or locale allowlists beside routes; treating seed `urlPattern` as a second source of truth for path shape; duplicating slug normalization beside `localePath`; inventing legal URLs beside Site Chrome

**Site Chrome**:
Brand, primary nav, language switcher, mobile menu, and footer — the persistent public-site frame outside the page body (`src/platform/site-chrome/`). Locale-switch href policy is pure under `src/platform/site-chrome/` (paired entry, else locale home per ADR 0007). Identity + primary nav + footer menu + footer business load once via `loadSiteChromeFrame` (parallel), shared by SEO and chrome; Impostazioni sito arrives through that frame's globals adapter (`loadImpostazioniSito`), not a second `site_globals` fetch. Base is the document shell only (places header before `<main>`, footer after). Cookie settings posts Consent Gate withdraw; it does not invent a second cookie API.
_Avoid_: Base owning menu/business fetch or switcher policy; routes re-fetching site settings for SEO beside the shell frame; dumping switcher rules into `i18n/utils`; splitting brand/nav/lang/mobile/footer into pass-through Astro files; inventing a full public-routes unification for the switcher; bolting consent policy into layout markup outside Consent Gate

**Footer**:
Site Chrome bottom frame: brand title + tagline, EmDash `footer` menu columns (Explore / Elsewhere), a hardcoded Legal column via `legalPagePath` / `LEGAL_PAGE_SLUGS` plus Cookie settings (Consent Gate withdraw), optional business identity from `site_globals` (`business_name`, `business_address`, `vat_number`, `contact_email`, all `translatable: false`), and credit line (`src/platform/site-chrome/site-footer.astro`).
_Avoid_: inventing legal URLs in the EmDash footer menu; putting `.site-footer*` rules in `theme.css`; a second settings/globals fetch beside `loadSiteChromeFrame`

**Libro**:
L’opera di Flavia sul cibo in Puglia (il titolo “Puglia”), presentata sul sito attraverso le sue Edizioni. Non ha una pagina propria.
_Avoid_: blocco homepage, prodotto, merchandise; non confondere con Edizione

**Edizione**:
Una variante pubblicata del Libro (internazionale, speciale), con copertina, testi e acquisto propri.
_Avoid_: Libro (per indicare una singola variante); version; SKU; product variant

**Sezione Libro**:
Blocco della homepage che presenta le Edizioni scelte dall’editor, nell’ordine scelto, e rimanda alle loro Schede.
_Avoid_: elenco automatico di tutte le Edizioni; CTA di acquisto (sta sulla Scheda)

**Scheda Edizione**:
La pagina dettaglio di una Edizione, l’unico punto da cui la si acquista. Il link indietro torna alla Sezione Libro.
_Avoid_: product page; pagina del Libro (come se l’opera avesse una sola pagina); pagina hub dei libri

**Modello Scheda Edizione**:
Dati di presentazione assemblati da Edizione + locale (`buildSchedaEdizione`): parti del titolo (opera / edizione), copertina, CTA di acquisto, body. Lo consuma il modulo di presentazione Scheda Edizione; la route solo carica e fa SEO. Il parse del titolo (`parseEdizioneTitle`) è condiviso con la Sezione Libro.
_Avoid_: props bag della page; confondere con lo schema CMS di `libri`

**Tour**:
Esperienza cibo guidata di Flavia: di solito in un paese pugliese, a volte un formato speciale senza singolo paese (cena narrativa, MICE, su misura). Non è un itinerario di viaggio plurigiornaliero in Italia.
_Avoid_: viaggio, pacchetto (salvo copy marketing), itinerario (come termine definitorio)

**Catalogo Tour**:
La pagina che elenca tutti i Tour, con teaser verso le Schede Tour. Il body vive in `src/surfaces/tour/catalogo/catalogo-tour.astro`; la route solo carica e fa SEO.
_Avoid_: lista tour; product listing; «catalogo» per indicare una collection CMS

**Modello Catalogo Tour**:
Dati di presentazione assemblati da una pagina di Tour + ordine `featured_tours` + locale (`buildCatalogoTour`): ranking featured→resto, intro, empty, pager. Lo consuma il modulo di presentazione Catalogo Tour.
_Avoid_: sort inline nella route; confondere con Sezione Tour (solo featured, senza catalogo completo)

**Scheda Tour**:
La pagina dettaglio di un Tour: racconto dell’esperienza accanto alla colonna prenotazione (dettagli pratici e Prenotazione). L’hero mostra titolo e gallery CMS; la riga secondaria dell’hero non è resa in UI — il campo CMS `excerpt` resta in seed e admin (scelta di prodotto, non sottotitolo visibile).
_Avoid_: product page, pagina prodotto, PDP, tour detail (come nome di dominio); Add to cart; usare «sottotitolo» per l’`excerpt` hero quando si parla di cosa vede il visitatore

**Modello Scheda Tour**:
Dati di presentazione assemblati da Tour + Impostazioni sito + locale (`buildSchedaTour`): gallery hero (`featured_image` + repeater `gallery` sul documento Tour), specs, URL Prenotazione, body, FAQ. Lo consuma il modulo di presentazione Scheda Tour; la route solo carica e fa SEO. Distinto dal blocco kit **`editorial_gallery`** (griglia in pagine composer), che ha gruppo lightbox proprio per blocco.
_Avoid_: props bag della page; PDP view-model generico; confondere gallery hero Scheda con `editorial_gallery`; confondere con lo schema CMS del Tour

**Impostazioni sito**:
Entry unica di impostazioni globali dei contenuti (FAQ condivisa, URL Calendly predefinito, dettagli business del footer, e simili). Non è una pagina pubblica. Si carica una sola volta via `loadImpostazioniSito` (`src/platform/impostazioni-sito/`, slug fisso `site_globals`/`site`, fallback contenuto richiesto → EN → IT); Site Chrome ne proietta il business per il footer, la Scheda Tour FAQ e Calendly predefinito.
_Avoid_: le impostazioni generali di EmDash (titolo, tagline); config; secondo fetch `site_globals` accanto al frame chrome

**Prenotazione**:
Richiesta su Calendly dalla colonna prenotazione della Scheda Tour, dietro Consent Gate. Vale l’URL Calendly del Tour, altrimenti quello predefinito in Impostazioni sito. Il pagamento passa da Stripe dentro Calendly.
_Avoid_: acquisto, Add to cart, carrello, checkout, booking (come nome di dominio)

**Consent Gate**:
Shared first-party gate in front of every third-party embed (`src/platform/consent-gate/`, `/api/consent`): placeholder that names the provider, POST grant without JS, one technical cookie (purpose tokens, ≤6 months), and withdraw for footer Cookie settings. Providers (Calendly Prenotazione today) keep only their boot/DOM adapter + copy; they do not own cookie or return-path. Scheda mounts the cookie-aware Calendly host as a server island (`src/surfaces/tour/scheda/prenotazione/prenotazione-embed.astro`) so route caching can share the tour shell.
_Avoid_: CMP; site-wide cookie banner; per-vendor consent modules that reimplement grant/cookie/return-path; inventing a second DOM boot adapter before a second embed exists; baking grant state into a shared cached Scheda HTML

**Fase embed Prenotazione**:
Stadio dello shell Calendly nella colonna Prenotazione (`boot` → `calendar` → `time_select` → `invitee`) che guida l’altezza dell’host. Fase e URL embed sono pura; DOM e widget restano adapter. Il DOM adapter è host-scoped (postMessage → iframe source) e il boot passa da un adapter di consenso cookie-gated sul Consent Gate (always-allow resta solo come baseline di test).
_Avoid_: step Calendly generico; fase di schema migration (Pre/Post phase); fan-out altezza a tutti gli host

**URL embed Prenotazione**:
URL Calendly già decorato per l’iframe/widget (flag hide-chrome, colori, testo pulsante). L’host riceve l’URL risolto del Tour; la decorazione è interna al modulo embed. `hide_gdpr_banner` solo dopo grant Consent Gate.
_Avoid_: calendly_url grezzo del Tour; link SumUp

**Modello Homepage**:
Dati di presentazione assemblati da entry homepage + featured refs + identità sito (`buildHomepage`): bag per ciascuna Sezione e SEO. Lo consumano le Sezioni; la route solo carica e fa SEO.
_Avoid_: props bag della page; confondere con lo schema CMS di `homepage`; ridisegnare le Sezioni

**Sezione Hero**:
Blocco di apertura della homepage (titolo, sottotitolo, immagine, CTA verso Catalogo Tour e Sezione Libro). Non è l’`editorial_hero` delle Pages.
_Avoid_: hero generico; confondere con editorial_hero / SchedaTourHero

**Sezione Tour**:
Blocco della homepage che presenta i Tour in evidenza, con Punteggio e Recensioni Google, e rimanda al Catalogo Tour.
_Avoid_: lista tour; chiamare questo blocco «Catalogo Tour»; product grid

**Formazione**:
L’offerta B2B di Flavia: percorsi e incontri per aziende e professionisti intorno alla cultura del cibo, presentata come una sola landing (`pages` entry con slug `training`). I singoli percorsi non sono entry separate finché non si decide un catalogo.
_Avoid_: corso, workshop (come nome di entità), education

**Sezione Formazione**:
Blocco della homepage con titolo, sottotitolo, foto e testo CTA *propri* (non letti dalla landing Formazione), che rimanda alla landing.
_Avoid_: pagina formazione, catalogo corsi

**Sezione Dicono di me**:
Blocco della homepage (titolo, sottotitolo, Loghi partner) che mostra le collaborazioni di Flavia. Nessuna landing dedicata né CTA verso una pagina Collaborazioni.
_Avoid_: Sezione Collaborazioni; Credibilità; Fiducia; trust section; testimonianze; Collaborazioni (come pagina)

**Logo partner**:
Marchio di un’azienda o organizzazione con cui Flavia ha collaborato, mostrato nella Sezione Dicono di me.
_Avoid_: sponsor, cliente (salvo copy)

**Punteggio Google**:
Valutazione aggregata del profilo Google di Flavia (voto, numero di recensioni, link al profilo) dal plugin `@spaghettiabc/google-reviews`, mostrata nella Sezione Tour accanto alle Recensioni Google. Non è un campo CMS sulla homepage.
_Avoid_: rating globale, score widget; campi `google_*` sulla homepage

**Recensione Google**:
Citazione da Google (stelle, testo, autore) sincronizzata dal plugin `@spaghettiabc/google-reviews` (Business Profile; in locale anche mock sync), con selezione «in evidenza» e testo display editabile in admin; mostrata nello strip della Sezione Tour. In pubblico niente avatar (nome autore only; media first-party possibile più avanti — #75); l’URI foto Google non va in pagina. Non vive in una content collection né come repeater sulla homepage.
_Avoid_: Testimonianza, testimonial, review widget Google; paste di link di condivisione Maps (#4, scartato); seed/demo quotes CMS; hotlink `authorPhotoUri` sul pubblico

**Newsletter**:
Canale di aggiornamento di Flavia (ricette di stagione, eventi e novità). Sul sito è una sezione di iscrizione in homepage; non è (ancora) una landing dedicata né un provider collegato.
_Avoid_: mailing list (come nome UI), iscriviti (come nome di entità)

**Sezione Newsletter**:
Blocco della homepage con titolo, sottotitolo e casella email per l’iscrizione (per ora solo interfaccia, senza invio reale).
_Avoid_: pagina newsletter, form contatti

## Schema migration loop

Toolchain vocabulary for evolving `seed/seed.json` into immutable migrations and applying them on staging/production. Not Flavia’s site domain.

**Canonical schema**:
Normalised, comparable shape of collections and fields (defaults filled, volatile keys stripped, stable order) used for hashing and diffs.
_Avoid_: raw `seed.json`; live admin JSON as-is; “schema document”

**Schema hash / hash-chain position**:
SHA-256 of a canonical schema at a known point on the migration replay. The full position list includes every op-prefix (base, pre, full, and partial); the coarse **chain state** view keeps only base|pre|full. Positions are derived by replaying committed migrations — there is no separate ledger.
_Avoid_: ledger; migration log; version number as the identity of live schema

**Partial position**:
Live schema hash matches an interrupted mid-migration op-prefix (between ops of one migration), not a complete chain state. Apply resumes from there; it is not DRIFT.
_Avoid_: DRIFT; “behind” / pending when the apply was cut mid-migration

**Migration**:
Immutable generated JSON (and optional sibling backfill module) that takes the schema from one hash-chain position to the next. Once committed, it is never edited.
_Avoid_: schema patch; admin save; changelog entry

**DRIFT**:
Live schema hash is not any position on the committed migration chain — including partials (usually an out-of-band admin edit). Exit 4.
_Avoid_: SEED_DRIFT; “out of date” when the live schema is simply behind pending migrations; Partial position

**SEED_DRIFT**:
Working-tree `seed/seed.json` no longer matches the final hash of the committed migrations. Exit 1; fix with `schema:generate`.
_Avoid_: DRIFT; live drift

**Pre phase**:
Apply steps before the Worker/code deploy: additive and update ops, then backfills. Removals wait for post.
_Avoid_: “before deploy” as a vague label; calling backfills a separate phase

**Post phase**:
Apply steps after the code deploy: `removeField` / `deleteCollection`, so old code never reads a missing column.
_Avoid_: cleanup phase; destructive phase (destructive is a property of ops, not the phase name)

**STOP**:
Generator refusal: `schema:generate` will not invent an ambiguous or unsupported migration. Exit 3 with a STOP code, details, and hint.
_Avoid_: error; failure; blocked (BLOCKED is exit 5 at apply time)

**Backfill**:
Content transform that copies or maps values when the schema expands (often into a new field). Writes stage-only pending drafts and never publishes; the pending-draft gate blocks destructive post ops until every entry carries the backfilled value (or the draft is discarded).
_Avoid_: data migration (as a synonym that hides the draft gate); content seed

**Schema loop / Rehearse**:
The edit → generate → check → PR cycle; Rehearse is the dress rehearsal that seeds from merge-base, applies all migrations on a throwaway local server, and asserts live == model == seed without touching the checkout’s own DB.
_Avoid_: staging apply as “rehearse”; local `npm run dev` wipe/reseed as the rehearsal
