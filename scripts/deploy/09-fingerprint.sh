#!/usr/bin/env bash
# Print the EmDash migration fingerprint for the pinned staging D1.
set -euo pipefail
source "$(cd "$(dirname "$0")" && pwd)/common.sh"

load_cloudflare_env

# emdash migrate reads the manifest the build writes.
npm run build:staging
report=$(staging_migrate --status --json)
fingerprint=$(printf '%s' "$report" | helper target-fingerprint)

echo
echo "D1: $(helper config d1)"
echo "EMDASH_TARGET_FINGERPRINT=$fingerprint"
echo "Next: scripts/deploy/10-github.sh $fingerprint"
