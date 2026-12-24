# AGENTS.md

Spaghetti ABC is Flavia Giordano's site (Tour, Libro, Formazione) built on EmDash + Astro. The bilingual model is English (default) and Italian; the site is English-only for now ([ADR 0016](docs/adr/0016-temporary-en-only-site.md)). Local dev runs on Node + SQLite + local uploads; staging and production run on Cloudflare Workers + D1 + R2.

## People

- **Giovanni** — tech lead and main developer. Owns architecture, toolchain, hosting, schema shape, and public URLs.
- **Chiara** — designer, second in charge. Works directly in code; drives product decisions through grilling sessions.
- **Flavia** — the site owner and content editor. Works only in the EmDash admin. Write anything addressed to her in Italian.

## Working here

- **Refactor, don't patch.** Before fixing or extending behaviour, judge whether the code you're touching fits the change. Special cases, flags threaded through layers, duplicated logic, or a fix that lands far from its cause mean the seam is wrong: refactor it as part of the change, and say what moved and why in your summary or PR. Keep one source of truth — shared layout lives in `src/platform/styles/theme.css` and shared platform/surface modules, not page-local copies.
- **Propose ADR-worthy changes first.** Toolchain, hosting, schema shape, public URLs, or anything that contradicts an ADR in `docs/adr/`: propose it to Giovanni with the trade-off and wait for a decision. Record the outcome as an ADR.
- **Comments are _why_, never _what_.** Keep a comment only when deleting it would lose intent, a constraint, or a gotcha the code cannot express.
- **Docs are a thin layer** of context and navigation. Record what the code cannot show (intent, conventions, gotchas) and point at the code for everything else; anything a reader can derive from one file or command stays in the code. Fix a doc in the same change that makes it wrong.
- **Titles:** commits, PRs, and issues use [Conventional Commits](https://www.conventionalcommits.org/): `type(optional-scope): imperative summary`.
- **Commits:** only when asked. Partition the dirty tree by independent _why_ (separately reviewable or revertable), one commit per concern, each leaving the tree buildable. Leave unrelated dirty work untouched.
- **Branches:** one branch and PR per GitHub issue; the PR title ends with `(#N)`. In a Cursor worktree, the dev server port is `PORT` in `.env.local`.
- **Toolchain:** npm only; Node is pinned in `mise.toml` (run commands through mise). Before merging changes to the Worker runtime, bindings, or media paths, run `npm run workerd:check`.
- **npm script names:** standard tasks go first with the target after (`build:staging`, `test:schema`); everything else is `area:action` (`schema:check`, `content:push`). `npm test` runs every `test:*` suite, so add new suites to it.
- **Platform APIs:** verify against the docs MCPs in `.cursor/mcp.json` rather than memory: EmDash (`search_docs`), Astro (`search_astro_docs`), and Cloudflare for Workers, D1, R2, and Wrangler.
- **Locales:** pages live in root `src/pages/`. Prefixed locale folders (`src/pages/it/**` when Italian is on) are generated from the Public route map. After adding, removing, or renaming a page, update that map in `src/platform/public-routes.ts` and run `npm run locales:sync`. Astro `i18n.locales` is the runtime locale list.
- **Fields:** on every field you add or change, decide whether it is per-locale copy (`translatable`, the default) or shared across EN/IT (`translatable: false` — URLs, metrics, form headings, references). Set it in `seed/seed.json`; the admin does not expose it.
- **Schema changes:** `seed/seed.json` collections/fields are the single source of truth. After editing them (or `npm run schema:pull` from your own dev server), run `npm run schema:generate` and commit the seed with the new `schema/migrations/` file. Migrations already on `main` (and applied on staging) are immutable; migrations that exist only on a PR branch may be rewritten. Run `npm run schema:check` before committing schema or `src/` changes. The generator's STOP codes, the expand pattern for renames/type changes, and the exit-code table are in [`docs/schema-changes.md`](docs/schema-changes.md); read it first. Staging's admin is read-only for schema (DRIFT exit 4 means someone edited it: `schema:drift`, never overwrite). `npm run local:wipe` (also part of `dev:seed` and `dev:empty`) refuses to wipe a `data.db` with unsaved schema edits; use `FORCE_WIPE=1` only when the user asked. Remove a field's `src/**` references before removing the field.
- **Public pages** are server-rendered and work without JavaScript; add behaviour with a component `<script>`. When a component needs real client state, use a lazily hydrated React island (`client:visible` / `client:idle`). React is already a dependency; add no other UI framework.
- **Seed content:** `seed/seed.json` is schema only. Content meant for the real site goes in `seed/content/`, test data in `seed/demo/` ([ADR 0018](docs/adr/0018-seed-split.md)). `npm run content:push` writes to a live site: run it only when the user asks.
- **Local data:** `npm run dev` keeps `data.db` + `uploads/` and seeds only when there is no database, so changes in `seed/` do not show until you run `npm run dev:seed` (wipe, seed, start). `npm run dev:empty` starts with no data. Stop dev before `local:seed` or `local:wipe`; `local:push` (the same as `content:push`, against this checkout's dev server) needs it running.

## Source guidance

- **Naming a domain concept** → [`GLOSSARY.md`](GLOSSARY.md).
- **Finding where a surface lives, or editing pages, locale code, or the seed** → [`docs/site-structure.md`](docs/site-structure.md).
- **Why something is built this way, or before reversing it** → [`docs/adr/`](docs/adr/README.md).
- **Privacy, cookies, consent, legal pages** → code rules, provisional legal texts, and where the launch checklist lives [`docs/compliance/README.md`](docs/compliance/README.md); legal reasoning and sources in [`docs/research/gdpr-privacy-cookie-compliance.md`](docs/research/gdpr-privacy-cookie-compliance.md).
- **Schema, seed, queries, Portable Text, menus** → `building-emdash-site` skill (`.agents/skills/`).
- **The `plugins/` packages** → `creating-plugins` skill.
- **EmDash CLI (content, media, types, export)** → `emdash-cli` skill.
- **Changing collections or fields** → [`docs/schema-changes.md`](docs/schema-changes.md).
- **Deploys, environments, email, domain DNS, content copies, wiping staging, stuck migration lock** → [`docs/deploy/`](docs/deploy/README.md).

## Invariants

- `src/live.config.ts` is EmDash boilerplate; leave it as is.
- Astro `i18n.routing.prefixDefaultLocale` stays off: it makes `/_emdash/admin` return 404.
