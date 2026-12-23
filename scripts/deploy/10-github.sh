#!/usr/bin/env bash
# Set the GitHub Actions secret and variables for the staging deploy.
# Usage: 10-github.sh <fingerprint>
set -euo pipefail
source "$(cd "$(dirname "$0")" && pwd)/common.sh"

[[ $# -eq 1 ]] || die "usage: $0 <fingerprint>   # from scripts/deploy/09-fingerprint.sh"
fingerprint=$1
helper check-target-fingerprint "$fingerprint"

load_cloudflare_env
load_env_key STAGING_URL
load_env_key CONTACT_SENDING_IDENTITY
url=$(helper origin "${STAGING_URL:-}")
d1_id=$(helper config d1)
kv_id=$(helper config kv)
repo=$(github_repo)

# CI migrates the D1 named here but deploys the IDs pinned on main; they must agree.
git fetch --quiet origin main
main_config=$(git show origin/main:cloudflare.config.ts)
[[ "$main_config" == *"$d1_id"* && "$main_config" == *"$kv_id"* ]] ||
	die "main pins other D1/KV IDs than this checkout. Merge the cloudflare.config.ts change first."

echo "This updates GitHub Actions settings for $repo:"
echo "  CLOUDFLARE_API_TOKEN       from .env"
echo "  CLOUDFLARE_ACCOUNT_ID      $CLOUDFLARE_ACCOUNT_ID"
echo "  D1_DATABASE_ID             $d1_id"
echo "  EMDASH_TARGET_FINGERPRINT  $fingerprint"
echo "  STAGING_URL                $url"
echo "  CONTACT_SENDING_IDENTITY   ${CONTACT_SENDING_IDENTITY:-(not in .env, left as it is on GitHub)}"
confirm "Write these to $repo?"

printf '%s' "$CLOUDFLARE_API_TOKEN" | gh secret set CLOUDFLARE_API_TOKEN --repo "$repo"
gh variable set CLOUDFLARE_ACCOUNT_ID --body "$CLOUDFLARE_ACCOUNT_ID" --repo "$repo"
gh variable set D1_DATABASE_ID --body "$d1_id" --repo "$repo"
gh variable set EMDASH_TARGET_FINGERPRINT --body "$fingerprint" --repo "$repo"
gh variable set STAGING_URL --body "$url" --repo "$repo"
if [[ -n "${CONTACT_SENDING_IDENTITY:-}" ]]; then
	gh variable set CONTACT_SENDING_IDENTITY --body "$CONTACT_SENDING_IDENTITY" --repo "$repo"
fi

echo
echo "The Deploy workflow also needs the EMDASH_TOKEN secret, created in the staging admin:"
echo "  gh secret set EMDASH_TOKEN --repo $repo"
echo "Then: gh workflow run Deploy --repo $repo"
