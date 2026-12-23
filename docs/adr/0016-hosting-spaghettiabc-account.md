# Hosting on the spaghettiabc Cloudflare account

Staging used to live on a personal Cloudflare account, and production did not exist. Both environments now belong on the **spaghettiabc** account so billing, tokens, and ownership match the org, and so staging can be a faithful dress rehearsal for production. Cloudflare has no account-to-account transfer for Workers, D1, R2, or KV — the move is recreate, copy content, cut over ([#119](https://github.com/spaghettiabc/website/issues/119)).

**Decision:**

- Staging **and** production run on the spaghettiabc Cloudflare account.
- Each environment has its **own** Worker, D1, R2 bucket, and SESSION KV (no shared storage across envs). The site adds root data files: resource names and bindings in `cloudflare.names.ts`; committed non-secret IDs in `cloudflare.ids.ts`. Lookups live in the local package `packages/cloudflare` (`@spaghettiabc/cloudflare`).
- Production first ships on `workers.dev`. A custom domain is a separate decision later.
- Production deploys stay **manual** (workflow dispatch / `deploy:production`) until go-live; `main` keeps deploying staging only.

**Rejected:** keeping staging on the personal account while production lives elsewhere (split ownership and drift); sharing D1/R2/KV across environments; putting a custom production domain in the same cutover as the account move.

**Status:** `accepted` ([#119](https://github.com/spaghettiabc/website/issues/119)).
