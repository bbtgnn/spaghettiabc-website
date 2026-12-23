#!/usr/bin/env bash
# Print the EmDash migration fingerprint for the pinned staging D1.
set -euo pipefail
source "$(cd "$(dirname "$0")" && pwd)/common.sh"

load_cloudflare_env

d1_id=${1:-$(staging_field d1)}
[[ -n "$d1_id" ]] || die "pass the D1 UUID, or pin it in cloudflare.config.ts first"

run npm run build:staging
payload=$(emdash migrate --status --json \
	--cloudflare-config cloudflare.config.ts \
	--cloudflare-mode staging \
	--account-id "$CLOUDFLARE_ACCOUNT_ID" \
	--d1 "$d1_id")

fingerprint=$(PAYLOAD="$payload" python3 - <<'PY'
import json, os, sys
raw = os.environ["PAYLOAD"]
start = min([i for i in (raw.find("{"), raw.find("[")) if i >= 0], default=-1)
if start < 0:
    sys.exit("migrate --status did not return JSON")
data = json.loads(raw[start:])
target = data.get("target") if isinstance(data, dict) else None
value = target.get("fingerprint") if isinstance(target, dict) else None
if not isinstance(value, str) or not value:
    sys.exit("could not find target.fingerprint in migrate --status JSON")
print(value)
PY
)

echo "D1: $d1_id"
echo "EMDASH_TARGET_FINGERPRINT=$fingerprint"
echo "Copy the fingerprint only, not the whole JSON."
