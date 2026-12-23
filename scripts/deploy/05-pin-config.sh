#!/usr/bin/env bash
# Pin staging D1 and KV IDs in cloudflare.config.ts.
# Usage: 05-pin-config.sh <d1-uuid> <kv-id>
set -euo pipefail
source "$(cd "$(dirname "$0")" && pwd)/common.sh"

d1_id=${1:-}
kv_id=${2:-}
[[ -n "$d1_id" && -n "$kv_id" ]] || die "usage: $0 <d1-uuid> <kv-id>"
[[ "$d1_id" =~ ^[0-9a-fA-F-]{36}$ ]] || die "D1 id does not look like a UUID: $d1_id"
[[ "$kv_id" =~ ^[0-9a-fA-F]{32}$ ]] || die "KV id does not look like a 32-char hex id: $kv_id"

python3 - "$d1_id" "$kv_id" <<'PY'
import pathlib, re, sys

d1_id, kv_id = sys.argv[1], sys.argv[2]
path = pathlib.Path("cloudflare.config.ts")
text = path.read_text()

text, n = re.subn(
    r'(const STAGING = \{[\s\S]*?d1: ")[^"]+(")',
    rf"\g<1>{d1_id}\2",
    text,
    count=1,
)
if n != 1:
    raise SystemExit("could not update STAGING d1 id")

text, n = re.subn(
    r'(const STAGING = \{[\s\S]*?kv: ")[^"]+(")',
    rf"\g<1>{kv_id}\2",
    text,
    count=1,
)
if n != 1:
    raise SystemExit("could not update STAGING kv id")

path.write_text(text)
print(f"pinned D1 {d1_id}")
print(f"pinned KV {kv_id}")
PY

echo
echo "Review the diff. Commit the IDs once they are the resources CI should use."
git diff -- cloudflare.config.ts
