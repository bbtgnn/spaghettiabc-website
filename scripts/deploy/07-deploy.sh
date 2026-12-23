#!/usr/bin/env bash
# Build and upload the staging Worker from this checkout: first deploy, or CI is unavailable.
# Unlike the Deploy workflow it applies no EmDash migrations and no schema changes.
set -euo pipefail
source "$(cd "$(dirname "$0")" && pwd)/common.sh"

load_cloudflare_env
load_env_key CONTACT_SENDING_IDENTITY

echo "Worker:  $(helper config worker)"
echo "D1:      $(helper config d1)"
echo "KV:      $(helper config kv)"
echo "Source:  $(git rev-parse --abbrev-ref HEAD) $(git rev-parse --short HEAD)$([[ -z "$(git status --porcelain)" ]] || echo ', with uncommitted changes')"
echo "Email:   ${CONTACT_SENDING_IDENTITY:-none}"
echo
if [[ -z "${CONTACT_SENDING_IDENTITY:-}" ]]; then
	echo "warning: no CONTACT_SENDING_IDENTITY in .env, so this build has no Cloudflare email provider."
fi
echo "This skips the migration and schema steps of the Deploy workflow. If staging is already"
echo "live, prefer: gh workflow run Deploy"
confirm "Deploy this checkout to $TARGET_ACCOUNT?"

npm run deploy:staging
echo
echo "First deploy? Put the Worker URL in .env as STAGING_URL."
echo "Next: scripts/deploy/08-put-secret.sh"
