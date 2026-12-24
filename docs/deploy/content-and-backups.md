# Content and backups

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
