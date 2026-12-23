# `cf` toolchain: bootstrap creates, deploy verifies

EmDash 1.8 and `@astrojs/cloudflare` 15 use the `cf` CLI with a typed `cloudflare.config.ts` (`staging` / `production` modes) instead of a Wrangler-first `wrangler.jsonc`. Deploy tooling can auto-provision missing D1/R2/KV when IDs are omitted; that path is not guaranteed to set EU jurisdiction, cannot commit discovered IDs from CI, and would let a mistyped production run create live resources ([#119](https://github.com/spaghettiabc/website/issues/119)).

**Decision:**

- Worker config is `cloudflare.config.ts` with explicit `--mode staging` or `production`. Package scripts and workflows always pass `--mode` (a bare `cf deploy` resolves to production under Vite/Astro).
- Resource **names** and committed **IDs** are root TypeScript data files (`cloudflare.names.ts`, `cloudflare.ids.ts`). The local package `packages/cloudflare` (`@spaghettiabc/cloudflare`) reads those files. Worker config and `cf:ensure` import types and functions from the package; lookup, ID resolution, and ensure decisions stay inside the package.
- **Bootstrap** (`npm run cf:ensure -- <env>`) is the only create path: look up by name from the names data (without evaluating Worker config), create missing resources, write that env’s block into `cloudflare.ids.ts`, apply tags. Idempotent; never deletes or recreates a non-EU resource.
- **Deploy** (`deploy:*`, Deploy workflow) runs `cf:ensure -- <env> --check` first, then build/migrate/`cf deploy`. Check verifies existence, ID match, and jurisdiction — it never creates. Missing production IDs make the config throw (fail closed).

Local authoring stays Node + SQLite (ADR-0009). Operator runbook: [`DEPLOY.md`](../../DEPLOY.md). Implementation: local package at `packages/cloudflare`; the site adds the root Worker config plus the two data files, the way an installed package would ask for root config.

**Rejected:** letting `cf deploy` / Wrangler auto-provision storage; dashboard-only create as the documented happy path; writing secrets into the IDs file; JSON name/ID files (TypeScript keeps the same literals typed and importable); putting names or IDs inside `cloudflare.config.ts` (`cf:ensure` must resolve names without evaluating Worker config, which fail-closes on missing production IDs); keeping implementation in a root `cloudflare/` folder (the site root should hold only the config files a package would ask you to add).

**Status:** `accepted` ([#119](https://github.com/spaghettiabc/website/issues/119)).
