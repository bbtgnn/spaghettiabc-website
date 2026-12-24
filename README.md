# Spaghetti ABC

The website of Flavia Giordano: her food Tours in Puglia, her Libro, and her Formazione offer for companies. English for now; Italian is the second locale in the bilingual model. Built on [EmDash](https://docs.emdashcms.com/) and Astro; Flavia edits everything in the EmDash admin.

## Quickstart

Node is pinned in [`mise.toml`](mise.toml); use mise (or install that version) and npm.

```bash
mise install
npm ci
npm run dev
```

The first start fills the local SQLite database and uploads from [`seed/`](docs/site-structure.md#seed); later starts keep them. To begin again from the seed, for example after pulling, use `npm run dev:seed`. The site runs on `http://localhost:4321` (in a Cursor worktree, on the `PORT` set in `.env.local`). Sign in to the admin without a passkey through `/_emdash/api/setup/dev-bypass?redirect=/_emdash/admin`.

## Further reading

- [`AGENTS.md`](AGENTS.md): how to work in this repo, for people and agents.
- [`docs/site-structure.md`](docs/site-structure.md): where each part of the site lives, and the gotchas.
- [`docs/adr/`](docs/adr/README.md): why the site is built this way.
- [`GLOSSARY.md`](GLOSSARY.md): the domain terms (Tour, Scheda Tour, Edizione, …).
- [`docs/deploy/`](docs/deploy/README.md): staging and production on Cloudflare.
- [`docs/schema-changes.md`](docs/schema-changes.md): changing collections and fields.
