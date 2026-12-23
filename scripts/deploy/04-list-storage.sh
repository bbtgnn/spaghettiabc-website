#!/usr/bin/env bash
# List D1, KV, and R2 on the staging Cloudflare account. Changes nothing.
set -euo pipefail
source "$(cd "$(dirname "$0")" && pwd)/common.sh"

load_cloudflare_env
jurisdiction=$(helper config jurisdiction)

echo
echo "== D1 =="
cf d1 list --fields uuid,name,jurisdiction
echo
echo "== KV =="
cf kv namespaces list --per-page 100
echo
echo "== R2 =="
cf r2 buckets list
echo
echo "== R2 (eu jurisdiction) =="
cf r2 buckets list --cf-r2-jurisdiction eu
if [[ -n "$jurisdiction" && "$jurisdiction" != "eu" ]]; then
	echo
	echo "== R2 ($jurisdiction jurisdiction) =="
	cf r2 buckets list --cf-r2-jurisdiction "$jurisdiction"
fi

echo
echo "Expected by cloudflare.config.ts:"
echo "  D1  $(helper config d1Name)  $(helper config d1)"
echo "  KV  $(helper config kvTitle)  $(helper config kv)"
echo "  R2  $(helper config r2)${jurisdiction:+  ($jurisdiction jurisdiction)}"
echo "If one is missing: scripts/deploy/05-ensure-storage.sh"
