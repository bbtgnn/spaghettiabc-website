# The seed is split into schema, real content, and demo data

`seed/seed.json` used to hold the schema, the content the real site needs, and test data for local dev. The setup wizard could only take all of it or none, so nothing real could reach staging or production without the test data.

**Decision:**

- `seed/seed.json` is schema only. `schema:check` refuses anything else in it.
- `seed/content/` is real content: the policies, the partner logos, menus, and redirects, with recipes to follow. `npm run content:push`, run by hand, sends it to a site.
- `seed/demo/` is test data. It is only ever loaded into the local database.
- `npm run dev` seeds only when there is no local database, so local edits survive a restart. `npm run dev:seed` starts again from the seed.
- `content:push` creates what is missing and never changes what exists, unless an item is named with `--replace`. Once content is on a site, its admin is the source, not this repo.
- Staging receives the push; production is an import of staging at go-live.

**Rejected:**

- Pushing content on every deploy: a deploy would then compete with Flavia's edits.
- Offering the real content in the setup wizard: it runs once per site, so later additions would still need a script.
- Pushing to production before go-live: EmDash imports only into a site with no content.

**Consequences:** a site set up from the wizard has no menus and no `/tours` redirects until content is pushed or imported. A database is seeded locally from the three parts composed into one file, because `$ref`s cross them.
