#!/usr/bin/env bash
# Pin staging D1 and KV IDs in cloudflare.config.ts. 05-ensure-storage.sh runs this for you.
# Usage: 06-pin-config.sh <d1-uuid> <kv-id>
set -euo pipefail
source "$(cd "$(dirname "$0")" && pwd)/common.sh"

[[ $# -eq 2 ]] || die "usage: $0 <d1-uuid> <kv-id>"
helper pin "$1" "$2"
echo "Pinned D1 $1"
echo "Pinned KV $2"

if git diff --quiet -- cloudflare.config.ts; then
	echo "cloudflare.config.ts already had these IDs."
else
	git --no-pager diff -- cloudflare.config.ts
	echo "Review the diff, then commit it and merge it to main before scripts/deploy/10-github.sh."
fi
