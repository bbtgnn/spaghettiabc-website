# EU jurisdiction for D1, R2, and KV

Public and admin data for this site should stay in the EU. Cloudflare sets data location for D1, R2, and KV **only at create time**; it cannot be added or changed later. SESSION KV is durable storage for admin sessions (edge cache may still serve reads outside the jurisdiction); the cross-Atlantic cost that matters for visitors is an uncached D1 read against the EU primary — public pages already mitigate that with Workers Cache ([#119](https://github.com/spaghettiabc/website/issues/119)).

**Decision:** create every environment’s D1, R2, and SESSION KV with jurisdiction `eu`. `cf:ensure` create and `--check` enforce it; production R2 bindings pass `jurisdiction: "eu"` once production IDs exist (`cloudflare.names.ts` `JURISDICTION`, read by `@spaghettiabc/cloudflare` and used in `cloudflare.config.ts`). Never delete/recreate a present non-EU resource automatically — fail loud and require an explicit operator decision.

**Consequences:** go-live checklist **D-5** and backlog **D6** close when production D1 + R2 (and KV) exist with `eu` and this ADR plus [`DEPLOY.md`](../../DEPLOY.md) document the path. Until then those items stay open; this ADR is the recorded decision, not the production create itself.

**Rejected:** EU on D1/R2 only (leaving KV unconstrained); relying on deploy auto-provision for jurisdiction; changing jurisdiction after create (impossible).

**Status:** `accepted` ([#119](https://github.com/spaghettiabc/website/issues/119)).
