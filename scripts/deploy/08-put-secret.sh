#!/usr/bin/env bash
# Upload EMDASH_ENCRYPTION_KEY from .env to the staging Worker. Never prints the key.
set -euo pipefail
source "$(cd "$(dirname "$0")" && pwd)/common.sh"

load_cloudflare_env

key=$(helper env-get EMDASH_ENCRYPTION_KEY)
[[ -n "$key" ]] || die "no EMDASH_ENCRYPTION_KEY in .env; run scripts/deploy/03-encryption-key.sh"
# On its own line: inside echo "$(...)" a malformed key would not stop the script.
fingerprint=$(printf '%s' "$key" | helper key-fingerprint)

echo "EMDASH_ENCRYPTION_KEY fingerprint: $fingerprint"
confirm "Set this key on $(helper config worker) in $TARGET_ACCOUNT?"

printf '%s' "$key" | cf workers secrets update EMDASH_ENCRYPTION_KEY --type secret_text
echo "Secret uploaded. Finish admin setup at the staging Worker's /_emdash/admin."
