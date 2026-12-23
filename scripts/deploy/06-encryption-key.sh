#!/usr/bin/env bash
# Generate EMDASH_ENCRYPTION_KEY into .env if one is not already set.
set -euo pipefail
source "$(cd "$(dirname "$0")" && pwd)/common.sh"

ensure_env_file

existing=$(read_env_value .env EMDASH_ENCRYPTION_KEY || true)
if [[ -n "$existing" ]]; then
	echo ".env already has EMDASH_ENCRYPTION_KEY."
	echo "Fingerprint: $(emdash secrets fingerprint "$existing")"
	echo "This script does not overwrite an existing key. Store the same value in a password manager."
	exit 0
fi

emdash secrets generate --write .env
written=$(read_env_value .env EMDASH_ENCRYPTION_KEY || true)
[[ -n "$written" ]] || die "failed to write EMDASH_ENCRYPTION_KEY to .env"
echo "Wrote a new EMDASH_ENCRYPTION_KEY to .env"
echo "Fingerprint: $(emdash secrets fingerprint "$written")"
echo "Copy the value from .env into a password manager. Worker secrets cannot be read back."
