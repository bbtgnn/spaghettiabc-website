# `cf` toolchain: bootstrap creates, deploy verifies

EmDash 1.8 and `@astrojs/cloudflare` 15 use the `cf` CLI with a typed `cloudflare.config.ts` (`staging` / `production` modes) instead of a Wrangler-first `wrangler.jsonc`. Deploy tooling can auto-provision missing D1/R2/KV when IDs are omitted; that path is not guaranteed to set EU jurisdiction, cannot commit discovered IDs from CI, and would let a mistyped production run create live resources ([#119](https://github.com/spaghettiabc/website/issues/119)).

**Decision:**

- Worker config is `cloudflare.config.ts` with explicit `--mode staging` or `production`. Package scripts and workflows always pass `--mode` (a bare `cf deploy` resolves to production under Vite/Astro).
- **Bootstrap** (`npm run cf:ensure -- <env>`) is the only create path: look up by name, create missing resources, write that env’s block into `cloudflare/ids.ts`, apply tags. Idempotent; never deletes or recreates a non-EU resource.
- **Deploy** (`deploy:*`, Deploy workflow) runs `cf:ensure -- <env> --check` first, then build/migrate/`cf deploy`. Check verifies existence, ID match, and jurisdiction — it never creates. Missing production IDs make the config throw (fail closed).

Local authoring stays Node + SQLite (ADR-0009). Operator runbook: [`DEPLOY.md`](../../DEPLOY.md). Implementation: `cloudflare/ensure/`, `cloudflare/ids.ts`, `cloudflare/names.ts`.

**Rejected:** letting `cf deploy` / Wrangler auto-provision storage; dashboard-only create as the documented happy path; writing secrets into the IDs file.

**Status:** `accepted` ([#119](https://github.com/spaghettiabc/website/issues/119)).
