# Deploy

Two environments on the spaghettiabc Cloudflare account, each with its own Worker, D1, R2 bucket, KV namespace, and encryption key. [`cloudflare.config.ts`](../../cloudflare.config.ts) is the only place that names the account, the Workers, and their storage. Why it works this way: [ADR 0017](../adr/0017-hosting-environments.md).

| | Staging | Production |
|--|---------|------------|
| Deploy | push to `main` | `gh workflow run Deploy -f environment=production` |
| GitHub settings | `staging` environment | `production` environment |

The [Deploy workflow](../../.github/workflows/deploy.yml) builds, migrates the EmDash core tables, applies the [schema](../schema-changes.md), and deploys the Worker. It never creates storage. Re-run staging with `gh workflow run Deploy`.

`npm run deploy:<environment>` uploads your checkout and skips migrations and schema. Use it for an environment's first deploy, or when GitHub Actions is unavailable.

## Everyday commands

| Task | Command / place |
|------|------------------|
| Admin | `<site URL>/_emdash/admin` |
| Add the repo's content to staging | [`npm run content:push`](content-and-backups.md#push-content-from-the-repo) |
| Try the staging build locally | `npm run workerd:check` |
| Core migration status | `npm run build:<environment>`, then `npm run migrate:<environment> -- --status` (needs an [API token](new-environment.md#cloudflare-api-token)) |

## Guides

- [New environment](new-environment.md): the one-time setup.
- [Email and Turnstile](email-and-turnstile.md): the contact form and system email, and why an enquiry was not delivered.
- [Domain DNS](domain-dns.md): move spaghettiabc.com from Register.it to Cloudflare, at launch.
- [Content and backups](content-and-backups.md): push content from the repo, copy it between sites, and what can be restored.
- [Wipe staging](wipe-staging.md): empty the staging database.
- [Stuck migration lock](stuck-migration-lock.md)

## When a deploy stops

| Message | Do |
|---------|----|
| `The Build Output targets account …` | Your shell or `.env` sets another `CLOUDFLARE_ACCOUNT_ID`: remove it |
| `Expected target fingerprint does not match the target` | Check that the account and D1 in `cloudflare.config.ts` are the intended ones, then [set the new fingerprint](new-environment.md#5-github-settings) |
| `The migration lock has been held since …` | [Stuck migration lock](stuck-migration-lock.md) |
| `DRIFT`, or any `schema:*` exit code | [Schema changes](../schema-changes.md#exit-codes) |
