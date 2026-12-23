#!/usr/bin/env bash
# Deploy the staging Worker.
set -euo pipefail
source "$(cd "$(dirname "$0")" && pwd)/common.sh"

load_cloudflare_env

d1_id=$(staging_field d1)
kv_id=$(staging_field kv)
worker=$(staging_field worker)
[[ -n "$d1_id" && -n "$kv_id" ]] || die "could not read STAGING D1/KV ids from cloudflare.config.ts"

echo "Cloudflare login:"
cf auth whoami
echo
echo "Will deploy $worker with D1 $d1_id and KV $kv_id"
confirm "Deploy staging to this account?" || die "stopped"

run npm run deploy:staging
echo
echo "If this is the first deploy, put the Worker URL in .env as STAGING_URL."
