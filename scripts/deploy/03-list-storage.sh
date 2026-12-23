#!/usr/bin/env bash
# List staging D1, KV, and R2 on the logged-in Cloudflare account.
set -euo pipefail
source "$(cd "$(dirname "$0")" && pwd)/common.sh"

load_cloudflare_env

d1_name=$(staging_field d1Name)
r2_name=$(staging_field r2)
worker=$(staging_field worker)
kv_title="${worker}-session"
jurisdiction=$(media_jurisdiction)

echo "Cloudflare login:"
cf auth whoami
echo

echo "== D1 =="
cf d1 list --fields uuid,name,jurisdiction
echo
echo "== KV =="
cf kv namespaces list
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
echo "Expected names from this repo:"
echo "  D1  $d1_name"
echo "  KV  $kv_title"
echo "  R2  $r2_name"
echo "If a resource is missing, run scripts/deploy/04-ensure-storage.sh"
