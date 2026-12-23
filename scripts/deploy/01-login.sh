#!/usr/bin/env bash
# Install deps, log the cf CLI in, and save the account ID to .env.
set -euo pipefail
source "$(cd "$(dirname "$0")" && pwd)/common.sh"

need_cmd git

echo "Installing npm dependencies with the Node pin in mise.toml"
run npm ci
need_local_cli cf
need_local_cli emdash

echo
echo "Log the cf CLI into the Cloudflare account that should host staging."
cf auth login

echo
echo "Current Cloudflare login:"
cf auth whoami

ensure_env_file
account_id=$(account_id_from_whoami)
write_env_value .env CLOUDFLARE_ACCOUNT_ID "$account_id"
echo
echo "Saved CLOUDFLARE_ACCOUNT_ID to .env"
echo "Next: scripts/deploy/02-credentials.sh"
