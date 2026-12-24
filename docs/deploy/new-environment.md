# New environment (one-time)

The commands say `production`; staging is the same with its own names. You need the spaghettiabc Cloudflare account with [R2 enabled](https://dash.cloudflare.com/?to=/:account/r2), `npx cf auth login`, `gh`, and an API token.

### Cloudflare API token

[Create it](https://dash.cloudflare.com/profile/api-tokens) from the **Edit Cloudflare Workers** template, then add **D1: Edit**, which the template lacks. **Account resources:** the spaghettiabc account. **Zone resources**, if asked: all zones.

It goes in `.env` as `CLOUDFLARE_API_TOKEN` for the `migrate:*` commands (`cf auth login` is not enough for them), and in GitHub (step 5).

## 1. Create the storage in `eu`

Location is fixed at creation: storage created without `eu` has to be replaced, not edited. Use the names in `cloudflare.config.ts`.

```bash
# --mode staging only selects the account, which both environments share
npx cf d1 create --mode staging --jurisdiction eu --name spaghettiabc
npx cf kv namespaces create --mode staging --jurisdiction eu --title spaghettiabc-session
npx cf r2 buckets create --mode staging --cf-r2-jurisdiction eu --name spaghettiabc-media
```

Check that D1 and KV say `"jurisdiction": "eu"`, and that the bucket is in the `eu` list:

```bash
npx cf d1 list --mode staging
npx cf kv namespaces list --mode staging
npx cf r2 buckets list --mode staging --cf-r2-jurisdiction eu
```

## 2. Put the D1 and KV ids in `cloudflare.config.ts`

Commit them. Until both are set, every command for that environment stops.

## 3. First deploy, with a new encryption key

```bash
mkdir -p tmp
printf '{"EMDASH_ENCRYPTION_KEY":"%s"}\n' "$(npx emdash secrets generate)" > tmp/secrets.json
```

Save the key from `tmp/secrets.json` in the password manager **before** deploying: Cloudflare never shows it again. Each environment has its own key; do not reuse the one in `.env`.

```bash
npm run deploy:production -- --secrets-file tmp/secrets.json
rm tmp/secrets.json
```

Later deploys keep the key, and stop if the Worker has none.

**Never upload a different key to a live environment:** the plugin secrets stored with the old one (Turnstile, Google reviews, SMTP) become unreadable. To rotate, run `npx cf workers secrets update EMDASH_ENCRYPTION_KEY --mode <environment> --type secret_text` and paste `new-key,old-key`.

## 4. Finish the EmDash setup (you first)

1. Open `<site URL>/_emdash/admin` right away: whoever completes the wizard first is the admin.
2. Choose **Sito vuoto** (schema from the seed, no demo content) and register a passkey.
3. **Settings → Backups** → enable daily automatic backups.
4. Create a personal access token with scopes `schema:read schema:write content:read content:write`, for `EMDASH_TOKEN` below.

## 5. GitHub settings

Create a GitHub [environment](https://github.com/spaghettiabc/website/settings/environments) named `production`, limited to the `main` branch, with required reviewers. Staging's is named `staging` and needs no reviewers. Set these **in the environment**, not at repository level, so that only deploys from `main` can use them:

| Name | Kind | Value |
|------|------|-------|
| `CLOUDFLARE_API_TOKEN` | secret | the [API token](#cloudflare-api-token) |
| `EMDASH_TOKEN` | secret | from step 4 |
| `STAGING_URL` or `PRODUCTION_URL` | variable | site origin, no trailing slash |
| `EMDASH_TARGET_FINGERPRINT` | variable | `target.fingerprint` from the first command below |

```bash
npm run -s migrate:production -- --status --json
gh variable set EMDASH_TARGET_FINGERPRINT --env production
gh variable set PRODUCTION_URL --env production
gh secret set CLOUDFLARE_API_TOKEN --env production
gh secret set EMDASH_TOKEN --env production
```

The fingerprint identifies the account and database: CI refuses to migrate any other. Change it only when you mean to move the environment.

### For the PR check

The Schema workflow compares each PR with staging. PR branches cannot use the `staging` environment, so set these at **repository level** (no `--env`):

| Name | Kind | Value |
|------|------|-------|
| `STAGING_URL` | variable | the same as in `staging` |
| `EMDASH_TOKEN` | secret | a second token from staging's admin, with only `schema:read` |

`CONTACT_SENDING_IDENTITY`, the verified [sending address](email-and-turnstile.md#once-for-the-account), is also a repository variable: both environments share it.

## 6. Run the workflow

```bash
gh workflow run Deploy -f environment=production
```

Then set up [email and Turnstile](email-and-turnstile.md#on-each-environment).
