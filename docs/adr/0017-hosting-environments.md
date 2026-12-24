# Hosting environments are config; storage is created once, by hand

Staging and production run on the spaghettiabc Cloudflare account, each with its own Worker, D1, R2 bucket, KV namespace, and encryption key ([#119](https://github.com/spaghettiabc/website/issues/119)). An environment is set up once and deployed hundreds of times, so the repeated path is automated and guarded, and the one-time path is a checklist.

**Decision:**

- `cloudflare.config.ts` is the single source for the account ID, names, and storage IDs. They are identifiers, not secrets. `cf` and `emdash migrate` both read them from there. An environment without IDs throws.
- D1, R2, and KV are created by hand in the `eu` jurisdiction, following [New environment](../deploy/new-environment.md). Personal data stays in the EU, and Cloudflare fixes the location at creation.
- Deploys never create storage (`--no-provision`), and stop when the Worker has no `EMDASH_ENCRYPTION_KEY`.
- One Deploy workflow serves both environments. Staging deploys on push to `main`; production is started by hand and first ships on `workers.dev`.
- Each environment's deploy credentials live in the GitHub environment of the same name, limited to `main`. The PR check cannot use those, so it has its own token, which can only read the schema. No name is set in both places: GitHub would silently fall back from one to the other.

**Rejected:**

- A bootstrap command (`cf:ensure`, planned in #119 and built in [#121](https://github.com/spaghettiabc/website/pull/121)) or a set of setup scripts: hundreds of lines to maintain and test for three create commands per environment, repeating checks that `cf` and EmDash already make.
- Letting `cf deploy` create missing storage: it creates KV outside the `eu` jurisdiction, and a mistake would start an environment on empty storage.
- Staging's credentials at repository level: a workflow on any branch could use its Cloudflare token.
- Account and database IDs in GitHub variables: a second copy that can disagree with the config.

**Consequences:** nothing re-checks the jurisdiction after setup. It cannot change, so the check belongs to the checklist.
