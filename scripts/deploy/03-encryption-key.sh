#!/usr/bin/env bash
# Generate EMDASH_ENCRYPTION_KEY into .env if one is not already set.
set -euo pipefail
source "$(cd "$(dirname "$0")" && pwd)/common.sh"

need_local_cli emdash
ensure_env_file

if [[ -n "$(helper env-get EMDASH_ENCRYPTION_KEY)" ]]; then
	echo ".env already has EMDASH_ENCRYPTION_KEY. This script does not overwrite it."
else
	emdash secrets generate --write .env
	chmod 600 .env
fi

fingerprint=$(helper env-get EMDASH_ENCRYPTION_KEY | helper key-fingerprint)
echo "Fingerprint: $fingerprint"
echo "Keep the value from .env in a password manager. Worker secrets cannot be read back."
echo "Next: scripts/deploy/04-list-storage.sh"
