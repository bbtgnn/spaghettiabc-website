#!/usr/bin/env bash
# Run `emdash migrate` against the pinned staging D1 with the credentials in .env.
# Usage: migrate.sh --status | --check | --take-over-lock <id> | ...
set -euo pipefail
source "$(cd "$(dirname "$0")" && pwd)/common.sh"

[[ $# -gt 0 ]] || die "usage: $0 <emdash migrate options>, e.g. --status"
[[ -f .emdash/migrations.json ]] || die "no migration manifest; run npm run build:staging first"
load_cloudflare_env >&2
staging_migrate "$@"
