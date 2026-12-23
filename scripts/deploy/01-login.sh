#!/usr/bin/env bash
# Install Node and deps, log the cf CLI in, and save the staging account ID to .env.
set -euo pipefail

here=$(cd "$(dirname "$0")" && pwd)
command -v mise >/dev/null 2>&1 || { echo "error: install mise first: https://mise.jdx.dev" >&2; exit 1; }
# A fresh clone has neither, and common.sh needs the pinned Node.
mise trust --quiet "$here/../../mise.toml"
(cd "$here/../.." && mise install)
source "$here/common.sh"

echo "Installing npm dependencies"
npm ci

echo
echo "Log the cf CLI into the Cloudflare login that can reach the staging account."
# An exported token would take precedence over the login we are about to make.
unset CLOUDFLARE_API_TOKEN CF_API_TOKEN
cf auth login

echo
ensure_env_file
previous=$(helper env-get CLOUDFLARE_ACCOUNT_ID)
account_id=$(select_account)
save_env_key CLOUDFLARE_ACCOUNT_ID "$account_id"
echo "Saved to .env: CLOUDFLARE_ACCOUNT_ID, $(helper account-label "$account_id")"

if [[ -n "$previous" && "$previous" != "$account_id" && -n "$(helper env-get CLOUDFLARE_API_TOKEN)" ]]; then
	echo "The account changed, so the API token in .env is probably for the old one."
	echo "Next: FORCE_TOKEN=1 scripts/deploy/02-credentials.sh"
else
	echo "Next: scripts/deploy/02-credentials.sh"
fi
