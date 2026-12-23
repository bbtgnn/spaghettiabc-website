#!/usr/bin/env bash
# Store the Cloudflare API token in .env. Never prints the token.
set -euo pipefail
source "$(cd "$(dirname "$0")" && pwd)/common.sh"

ensure_env_file
load_env_key CLOUDFLARE_ACCOUNT_ID
load_env_key CLOUDFLARE_API_TOKEN

if [[ -z "${CLOUDFLARE_ACCOUNT_ID:-}" ]]; then
	need_local_cli cf
	account_id=$(account_id_from_whoami)
	write_env_value .env CLOUDFLARE_ACCOUNT_ID "$account_id"
	export CLOUDFLARE_ACCOUNT_ID="$account_id"
	echo "Saved CLOUDFLARE_ACCOUNT_ID from cf auth whoami into .env"
else
	echo "CLOUDFLARE_ACCOUNT_ID is already in .env"
fi

if [[ -n "${CLOUDFLARE_API_TOKEN:-}" ]]; then
	echo "CLOUDFLARE_API_TOKEN is already in .env"
	echo "Re-run with FORCE_TOKEN=1 to replace it."
	if [[ "${FORCE_TOKEN:-}" != "1" ]]; then
		exit 0
	fi
fi

echo "Paste the Cloudflare API token. Input is hidden and written to .env."
prompt_and_save CLOUDFLARE_API_TOKEN "Cloudflare API token: " secret
echo "Saved CLOUDFLARE_API_TOKEN to .env"
