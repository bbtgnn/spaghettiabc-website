# Content and backups

## Push content from the repo

`content:push` sends [`seed/content/`](../site-structure.md#seed) to a site: policies, partner logos, Google reviews and the link to the Google profile, menus. It adds what is missing and skips what is already there, so it is safe to run again.

1. On the site, as an Admin, create a personal access token with scopes `content:read content:write media:write settings:manage`. Put it in `.env` as `EMDASH_TOKEN`. Do not widen the one GitHub uses.
2. Deploy first, so that the site has the collections.
3. Look, then push:

```bash
npm run content:push -- --url <site URL> --dry-run
npm run content:push -- --url <site URL>
```

- To rehearse it, run `npm run dev:empty`, then `npm run local:push` in a second terminal: it does the same on your machine, without a token. An empty site has no homepage and no Impostazioni sito, so their fields are skipped.
- To overwrite one item, name it as the script prints it: `--replace menu:primary`. Edits made in the admin are lost.
- The logos are a field of the homepage entry, and the Google profile link one of Impostazioni sito. If the entry does not exist yet, the field is skipped: create the entry, then run again.
- If the entry has unpublished edits, the field is added to that draft: publish it in the admin.
- **Do not push to production before the go-live import below.** It would no longer be empty, and EmDash would refuse the import.

## Copy content from one site to another

The target must have no content: a new site set up with **Sito vuoto**, or a [wiped](wipe-staging.md) one. Sign in to each site first with `npx emdash login --url <site URL>`.

```bash
npx emdash site export --url <source URL> --output site.emdash
npx emdash site import site.emdash --url <target URL> --analyze
npx emdash site import site.emdash --url <target URL> --plan sha256:<digest> --confirm
```

- If the analysis says the target cannot receive an import, clear the [relations the seed created](wipe-staging.md#site-import-after-wipe).
- The package has content, media, and editor email addresses: treat it like a database backup.
- It leaves out users, passkeys, and plugin settings. Set those again on the target.

[EmDash's guide](https://docs.emdashcms.com/guides/site-transfer/) lists everything a package contains.

## What can be restored

| What | Restorable? | Notes |
|------|-------------|--------|
| D1 Time Travel | Yes | Always on; 7 days on the Free plan, 30 on Paid. Rolls back every write since, editor edits included |
| EmDash JSON in R2 `backups/` | No | For inspection only |
| R2 media files | No | Kept only if you copy them elsewhere |
| `EMDASH_ENCRYPTION_KEY` | No | Keep it in the password manager; it is not in database backups |
