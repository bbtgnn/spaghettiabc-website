#!/usr/bin/env bash
# Set GitHub Actions secrets and vars for staging deploy.
# Usage: 10-github.sh [fingerprint]
set -euo pipefail
source "$(cd "$(dirname "$0")" && pwd)/common.sh"

load_cloudflare_env
need_cmd gh

fingerprint=${1:-}
d1_id=$(staging_field d1)
repo=$(github_repo)
url=$(staging_url)

[[ -n "$fingerprint" ]] || die "usage: $0 <fingerprint>   # from scripts/deploy/09-fingerprint.sh"
[[ -n "$d1_id" ]] || die "could not read STAGING D1 id from cloudflare.config.ts"

echo "This updates GitHub secrets and vars for $repo:"
echo "  CLOUDFLARE_ACCOUNT_ID=$CLOUDFLARE_ACCOUNT_ID"
echo "  D1_DATABASE_ID=$d1_id"
echo "  STAGING_URL=$url"
echo "  EMDASH_TARGET_FINGERPRINT=$fingerprint"
echo "  CLOUDFLARE_API_TOKEN from .env"
echo "It does not set EMDASH_TOKEN; create that in the staging admin after setup."
confirm "Write these GitHub secrets and variables?" || die "stopped"

printf '%s' "$CLOUDFLARE_API_TOKEN" | gh secret set CLOUDFLARE_API_TOKEN --repo "$repo"
gh variable set CLOUDFLARE_ACCOUNT_ID --body "$CLOUDFLARE_ACCOUNT_ID" --repo "$repo"
gh variable set D1_DATABASE_ID --body "$d1_id" --repo "$repo"
gh variable set STAGING_URL --body "$url" --repo "$repo"
gh variable set EMDASH_TARGET_FINGERPRINT --body "$fingerprint" --repo "$repo"

echo
echo "GitHub vars/secrets updated. Next:"
echo "  gh workflow run Deploy --repo $repo"
echo "  gh run watch --repo $repo"
echo "After admin setup: gh secret set EMDASH_TOKEN --repo $repo"
