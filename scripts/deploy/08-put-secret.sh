#!/usr/bin/env bash
# Upload EMDASH_ENCRYPTION_KEY from .env to the staging Worker. Never prints the key.
set -euo pipefail
source "$(cd "$(dirname "$0")" && pwd)/common.sh"

load_cloudflare_env

key=$(read_env_value .env EMDASH_ENCRYPTION_KEY || true)
[[ -n "$key" ]] || die "put EMDASH_ENCRYPTION_KEY in .env first (scripts/deploy/06-encryption-key.sh)"

echo "Will set EMDASH_ENCRYPTION_KEY on the staging Worker"
echo "Fingerprint: $(emdash secrets fingerprint "$key")"
confirm "Upload this key to the staging Worker?" || die "stopped"

printf '%s' "$key" | cf workers secrets update EMDASH_ENCRYPTION_KEY --mode staging --type secret_text
echo "Secret uploaded. Finish admin setup at the staging Worker /_emdash/admin URL."
