#!/usr/bin/env bash
# Store the Cloudflare API token in .env and check it reaches the staging account.
# Never prints the token. FORCE_TOKEN=1 replaces a stored one.
set -euo pipefail
source "$(cd "$(dirname "$0")" && pwd)/common.sh"

ensure_env_file
if [[ "${FORCE_TOKEN:-}" == "1" || -z "$(helper env-get CLOUDFLARE_API_TOKEN)" ]]; then
	prompt_token
else
	echo "CLOUDFLARE_API_TOKEN is already in .env. Replace it with FORCE_TOKEN=1."
fi

load_cloudflare_env
echo "Next: scripts/deploy/03-encryption-key.sh"
