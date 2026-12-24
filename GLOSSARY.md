# Spaghetti ABC

Dominio del sito di Flavia: esperienze sul cibo e contenuti editoriali presentati tramite EmDash.

## Language

**Locale**:
Lingua del sito in cui si legge una pagina, con le sue traduzioni dei contenuti e dell’interfaccia. Default pubblico: inglese. Il modello bilingue resta EN+IT; in questo momento il sito è solo inglese ([ADR 0016](docs/adr/0016-temporary-en-only-site.md)).
_Avoid_: confondere con la lingua parlata di un’Esperienza

**Public route map**:
The single module (`src/platform/public-routes.ts`) that owns how EmDash collections become public paths, which root segments are reserved, which root pages are mirrored under prefixed locales, and the `urlPattern` values seed must match. Callers use its path helpers (`toursCatalogPath`, `tourEntryPath`, `bookEntryPath`, `blogCatalogPath`, `blogEntryPath`, `recipesCatalogPath`, `recipeEntryPath`, `trainingPath`, `contactPath`, `legalPagePath`, `contentPublicPath`, `entrySlug`) instead of hardcoding `/experiences`/`/books`/`/blog`/`/recipes`/`/training`/`/contact`/`/privacy-policy` or re-normalizing slugs. Fixed `pages` slugs for Formazione and legal policies live here too (`TRAINING_PAGE_SLUG`, `LEGAL_PAGE_SLUGS`).
_Avoid_: scattering collection→path switches, reserved-slug sets, or locale allowlists beside routes; treating seed `urlPattern` as a second source of truth for path shape; duplicating slug normalization beside `localePath`; inventing legal URLs beside Site Chrome

**Site Chrome**:
Brand, primary nav, language switcher, mobile menu, and footer — the persistent public-site frame outside the page body (`src/platform/site-chrome/`). The language switcher is omitted when only one locale is active. Locale-switch href policy is pure under `src/platform/site-chrome/` (paired entry, else locale home per ADR 0007). Identity + primary nav + footer menu + footer business load once via `loadSiteChromeFrame` (parallel), shared by SEO and chrome; the frame also returns the Impostazioni sito entry (`impostazioniSito`), so pages read it there, not with a second `site_globals` fetch. Base is the document shell only (places header before `<main>`, footer after). Cookie settings posts Consent Gate withdraw; it does not invent a second cookie API.
_Avoid_: Base owning menu/business fetch or switcher policy; routes re-fetching site settings for SEO beside the shell frame; dumping switcher rules into `i18n/utils`; splitting brand/nav/lang/mobile/footer into pass-through Astro files; inventing a full public-routes unification for the switcher; bolting consent policy into layout markup outside Consent Gate

**Footer**:
Site Chrome bottom frame: brand title + tagline, EmDash `footer` menu columns (Explore / Elsewhere), a hardcoded Legal column via `legalPagePath` / `LEGAL_PAGE_SLUGS` plus Cookie settings (Consent Gate withdraw), optional business identity from `site_globals` (`business_name`, `business_address`, `vat_number`, `legal_email`, all `translatable: false`), and credit line (`src/platform/site-chrome/site-footer.astro`).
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

**Esperienza**:
Voce di catalogo per un’offerta vissuta di Flavia sul cibo e il territorio. **Tour** ne è un tipo (`kind` tour); altre voci usano `kind` other (cena narrativa, MICE, su misura, …). Si presenta con Scheda Esperienza e compare nel Catalogo Tour ed Esperienze.
_Avoid_: prodotto, servizio generico; usare «Tour» per ogni voce di catalogo

**Tour**:
Tipo di Esperienza (`kind` tour): di solito in un paese pugliese, con **Prenotazione** Calendly sulla Scheda. I formati speciali senza singolo paese che restano prenotabili su Calendly sono tour; gli altri sono `kind` other. Non è un itinerario di viaggio plurigiornaliero in Italia.
_Avoid_: viaggio, pacchetto (salvo copy marketing), itinerario (come termine definitorio); sinonimo di Esperienza

**Catalogo Tour ed Esperienze**:
La pagina che elenca tutte le Esperienze (tour e altre), con teaser verso le Schede Esperienza. Copy pubblico: EN «Tours & Experiences», IT «Tour ed Esperienze». Il body vive in `src/surfaces/tour/catalogo/catalogo-tour.astro`; la route solo carica e fa SEO.
_Avoid_: Catalogo Tour (nome di dominio superato); lista tour; product listing; «catalogo» per indicare una collection CMS

**Modello Catalogo Tour ed Esperienze**:
Dati di presentazione assemblati da una pagina catalogo + ordine `featured_tours` + locale (`buildCatalogoTour`): ranking featured→resto, intro, empty, pager. Lo consuma il modulo di presentazione Catalogo Tour ed Esperienze.
_Avoid_: sort inline nella route; confondere con Sezione Tour ed Esperienze (solo featured, senza catalogo completo); Modello Catalogo Tour (nome superato)

**Scheda Esperienza**:
La pagina dettaglio di un’Esperienza: racconto accanto alla colonna azione (dettagli pratici condivisi; **Prenotazione** se `kind` tour, **Richiesta** se `kind` other).
_Avoid_: Scheda Tour (nome di dominio superato); product page, pagina prodotto, PDP, tour detail (come nome di dominio); Add to cart

**Modello Scheda Esperienza**:
Dati di presentazione assemblati da Esperienza + Impostazioni sito + locale (`buildSchedaTour`): gallery, specs, colonna Prenotazione o Richiesta, body, FAQ. Lo consuma il modulo di presentazione Scheda Esperienza; la route solo carica e fa SEO.
_Avoid_: Modello Scheda Tour (nome superato); props bag della page; PDP view-model generico; confondere con lo schema CMS dell’Esperienza

**Impostazioni sito**:
Entry unica di impostazioni globali dei contenuti (FAQ condivisa, URL Calendly predefinito per i tour, titolo e sottotitolo dei Cataloghi Tour ed Esperienze e Blog, titolo, sottotitolo e informativa privacy del Modulo contatti, dettagli business del footer, titolo e testo del pulsante della card teaser «Esperienza su misura» / Contattami → Contatti, e simili). L’illustrazione CTA è un asset fisso in codice (`ragazza-pomodori`), non un campo CMS. Non è una pagina pubblica. Si carica una sola volta via `loadImpostazioniSito` (`src/platform/impostazioni-sito/`, slug fisso `site_globals`/`site`, fallback contenuto richiesto → EN → IT); Site Chrome ne proietta il business per il footer e la card CTA per Sezione Tour / Catalogo; la Scheda Esperienza usa la FAQ condivisa e, per `kind` tour, il Calendly predefinito quando l’entry non ha URL proprio; i cataloghi e il Modulo contatti usano titolo e sottotitolo CMS, con fallback alla copy di `ui.ts` se il campo è vuoto. Titolo e sottotitolo della Sezione Tour in homepage restano su `homepage`. `legal_email` è il mailto pubblico del Footer; la destinazione del Modulo contatti sta invece nelle impostazioni del plugin `contact-form` ([`ADR-0013`](docs/adr/0013-contact-form-email.md)).
_Avoid_: le impostazioni generali di EmDash (titolo, tagline); config; secondo fetch `site_globals` accanto al frame chrome; campi CTA sotto Homepage; illustrazione CTA editabile in admin; usare Email / PEC come inbox del form

**Prenotazione**:
Prenotazione su Calendly dalla colonna Prenotazione della Scheda Esperienza, solo per `kind` tour, dietro Consent Gate. Vale l’URL Calendly dell’Esperienza, altrimenti quello predefinito in Impostazioni sito; senza URL risolvibile non c’è embed. Il pagamento passa da Stripe dentro Calendly. Le Esperienze `kind` other non hanno Prenotazione né Calendly (`calendly_url` ignorato).
_Avoid_: acquisto, Add to cart, carrello, checkout, booking (come nome di dominio); Richiesta (colonna diversa)

**Richiesta**:
Messaggio di interesse inviato dal visitatore dalla colonna Richiesta della Scheda Esperienza (solo `kind` other): riusa il modulo contatto ([#87](https://github.com/bbtgnn/spaghettiabc-website/issues/87)), incluso Turnstile dietro Consent Gate (`turnstile`); niente Calendly; senza JavaScript resta il mailto. Il topic non compare: l’oggetto è il nome dell’Esperienza. In inglese: Enquiry.
_Avoid_: prenotazione, booking; form esperienza separato dal contatto

**Consent Gate**:
Shared first-party gate in front of every third-party embed (`src/platform/consent-gate/`, `/api/consent`): placeholder that names the provider, POST grant without JS, one technical cookie (purpose tokens, ≤6 months), and withdraw for footer Cookie settings. Providers (Calendly Prenotazione; Turnstile on Modulo contatti) keep only their boot/DOM adapter + copy; they do not own cookie or return-path. Scheda Esperienza (`kind` tour) mounts the cookie-aware Calendly host as a server island (`src/surfaces/tour/scheda/prenotazione/prenotazione-embed.astro`) so route caching can share the scheda shell.
_Avoid_: CMP; site-wide cookie banner; per-vendor consent modules that reimplement grant/cookie/return-path; inventing a second DOM boot adapter before a second embed exists; baking grant state into a shared cached Scheda HTML

**Fase embed Prenotazione**:
Stadio dello shell Calendly nella colonna Prenotazione (`boot` → `calendar` → `time_select` → `invitee`) che guida l’altezza dell’host. Fase e URL embed sono pura; DOM e widget restano adapter. Il DOM adapter è host-scoped (postMessage → iframe source) e il boot passa da un adapter di consenso cookie-gated sul Consent Gate (always-allow resta solo come baseline di test).
_Avoid_: step Calendly generico; fase di schema migration (Pre/Post phase); fan-out altezza a tutti gli host

**URL embed Prenotazione**:
URL Calendly già decorato per l’iframe/widget (flag hide-chrome, colori, testo pulsante). L’host riceve l’URL risolto dell’Esperienza tour; la decorazione è interna al modulo embed. `hide_gdpr_banner` solo dopo grant Consent Gate.
_Avoid_: calendly_url grezzo dell’entry; link SumUp

**Modello Homepage**:
Dati di presentazione assemblati da entry homepage + featured refs + identità sito (`buildHomepage`): bag per ciascuna Sezione e SEO. Lo consumano le Sezioni; la route solo carica e fa SEO.
_Avoid_: props bag della page; confondere con lo schema CMS di `homepage`; ridisegnare le Sezioni

**Sezione Hero**:
Blocco di apertura della homepage (titolo, sottotitolo, immagine, CTA verso Catalogo Tour ed Esperienze e Sezione Libro). Non è l’`editorial_hero` delle Pages.
_Avoid_: hero generico; confondere con editorial_hero / SchedaTourHero

**Sezione Tour ed Esperienze**:
Blocco della homepage che presenta le Esperienze in evidenza, con Punteggio e Recensioni Google, e rimanda al Catalogo Tour ed Esperienze. Copy pubblico allineato al catalogo (EN «Tours & Experiences», IT «Tour ed Esperienze»).
_Avoid_: Sezione Tour (nome di dominio superato); lista tour; chiamare questo blocco «Catalogo Tour ed Esperienze»; product grid

**Cornice**:
Lo chrome arrotondato con sfondo superficie intorno a un’immagine del kit editoriale (Testo e immagine, Immagine, Galleria). Di default presente; l’editor può toglierla per immagine («Immagine senza cornice»).
_Avoid_: frame (si confonde con Site Chrome); bordo; card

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
Marchio di un’azienda o organizzazione con cui Flavia ha collaborato, mostrato nella Sezione Dicono di me. Ogni logo può avere un Link CMS verso il sito o la pagina di quella collaborazione.
_Avoid_: sponsor, cliente (salvo copy)

**Punteggio Google**:
Valutazione aggregata del profilo Google di Flavia (voto, numero di recensioni, link al profilo) dal plugin `@spaghettiabc/google-reviews`, mostrata nella Sezione Tour ed Esperienze accanto alle Recensioni Google. Non è un campo CMS sulla homepage.
_Avoid_: rating globale, score widget; campi `google_*` sulla homepage

**Recensione Google**:
Citazione da Google (stelle, testo, autore) sincronizzata dal plugin `@spaghettiabc/google-reviews` (Business Profile; in locale anche mock sync), con selezione «in evidenza» e testo display editabile in admin; mostrata nello strip della Sezione Tour ed Esperienze. In pubblico niente avatar (nome autore only; media first-party possibile più avanti — #75); l’URI foto Google non va in pagina. Non vive in una content collection né come repeater sulla homepage.
_Avoid_: Testimonianza, testimonial, review widget Google; paste di link di condivisione Maps (#4, scartato); seed/demo quotes CMS; hotlink `authorPhotoUri` sul pubblico

**Blog**:
Collezione CMS di articoli di Flavia. Ogni Articolo ha titolo e un body a blocchi editoriali (lo stesso kit delle Pagine, hero incluso). In pubblico: Catalogo Blog a `/blog` e Articolo a `/blog/{slug}`; la voce di menu sta nella navbar.
_Avoid_: Pagine (composer delle landing); Newsletter; diario; journal; post come nome di dominio

**Catalogo Blog**:
La pagina `/blog` che elenca gli Articoli pubblicati e rimanda a ciascun Articolo.
_Avoid_: archive; listing page come nome di dominio

**Articolo**:
La pagina dettaglio di una voce Blog, composta con i blocchi editoriali.
_Avoid_: post; pagina CMS `pages`

**Ricetta**:
Contenuto di prima classe nel CMS: una ricetta di Flavia (collection `recipes`, URL `/recipes/{slug}`). Distinta da Articolo, Pagine e dal canale Newsletter.
_Avoid_: post, articolo, recipe post, `posts`

**Catalogo Ricette**:
La pagina indice che elenca le Schede Ricetta (`/recipes`).
_Avoid_: blog ricette, archive, listing page (come nome di dominio)

**Scheda Ricetta**:
La pagina dettaglio di una Ricetta a `/recipes/{slug}`: titolo, immagine, tempi, porzioni, ingredienti (in gruppi, se la ricetta ne ha più di uno), attrezzi, Curiosità, procedimento e ricette correlate per categoria. Una Ricetta è sempre un solo piatto; più Ricette nate insieme si rimandano con link nella Curiosità.
_Avoid_: recipe page, pagina ricetta (come nome di dominio), PDP

**Curiosità**:
Il testo libero che accompagna una Ricetta: storia del piatto, consigli, link ad altre Ricette. Campo `curiosity`, distinto dai passi del procedimento.
_Avoid_: nota, intro, descrizione

**Categoria ricetta**:
Taxonomy piatta (`recipe_category`) sulle Ricette, usata come etichette in admin, portata dalle categorie del vecchio sito. Vegetarian or vegan e Gluten free sono checkbox sulla Ricetta (`plant_based`, `gluten_free`).
_Avoid_: tag ricetta, category (generico)

**Newsletter**:
Canale di aggiornamento di Flavia (ricette di stagione, eventi e novità). Sul sito è la card Newsletter della Sezione Newsletter, con URL Substack editabile in admin; non è una landing dedicata né un form di iscrizione sul sito.
_Avoid_: mailing list (come nome UI), iscriviti (come nome di entità)

**Sezione Newsletter**:
Blocco della homepage con titolo, sottotitolo e tre card (Instagram, Newsletter, Blog); nell’admin il gruppo si chiama «Seguimi». Ogni card ha etichetta e sottotitolo CMS; gli URL Instagram/Newsletter sono campi CMS; la card Blog punta al Catalogo Blog.
_Avoid_: pagina newsletter; form iscrizione; Modulo contatti (percorso enquiry distinto)

**Modulo contatti**:
Percorso pubblico di enquiry (esperienza su misura, press, partnership, formazione, generico) separato da Newsletter e da Prenotazione. Pagina `/contact`, form HTML `method="post"` al plugin `plugins/contact-form`; delivery solo email, tramite il provider attivo in EmDash (le enquiry non si salvano in v1; [`ADR-0013`](docs/adr/0013-contact-form-email.md)). Campi: nome, email, messaggio, topic opzionale (`tailored` | `press` | `formazione` | `partnership` | `other`; la card «Esperienza su misura» lo preseleziona via `?topic=tailored`); destinazione = email nelle impostazioni del plugin. Anti-spam: honeypot + rate limit + Turnstile dietro Consent Gate (`turnstile`); mailto come fallback senza JS. Niente auto-reply in v1.
_Avoid_: form contatti (come sinonimo vago); contact form widget di terze parti; confondere con Sezione Newsletter o Calendly; installare il plugin EmDash cf-form come drop-in; archivio submission in admin

## Schema migration loop

Toolchain vocabulary for evolving `seed/seed.json` into migrations and applying them on staging/production. Not Flavia’s site domain.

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
Generated JSON (and optional sibling backfill module) that takes the schema from one hash-chain position to the next. Once it is on `main` (and applied on staging), it is never edited. A migration that exists only on a PR branch may be rewritten.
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
_Avoid_: staging apply as “rehearse”; local `npm run dev:seed` as the rehearsal
