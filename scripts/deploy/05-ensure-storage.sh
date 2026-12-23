#!/usr/bin/env bash
# Create missing staging D1, KV, and R2, then pin the live IDs in cloudflare.config.ts.
set -euo pipefail
source "$(cd "$(dirname "$0")" && pwd)/common.sh"

load_cloudflare_env

d1_name=$(helper config d1Name)
kv_title=$(helper config kvTitle)
r2_name=$(helper config r2)
jurisdiction=$(helper config jurisdiction)

# Look everything up before creating anything, so a failed lookup or a misplaced bucket
# leaves the account untouched.
r2_found=$(helper find r2 "$r2_name" "$jurisdiction")
if [[ -z "$r2_found" ]]; then
	for other in "" eu; do
		[[ "$other" != "$jurisdiction" ]] || continue
		elsewhere=$(helper find r2 "$r2_name" "$other")
		[[ -z "$elsewhere" ]] || die "R2 $r2_name exists in the ${other:-default} jurisdiction, but MEDIA in cloudflare.config.ts asks for ${jurisdiction:-default}. The Worker would not see it, and a bucket cannot change jurisdiction. Fix the MEDIA binding or use another bucket name."
	done
fi
d1_id=$(helper find d1 "$d1_name")
kv_id=$(helper find kv "$kv_title")

echo "  D1  $d1_name: ${d1_id:-missing}"
echo "  KV  $kv_title: ${kv_id:-missing}"
echo "  R2  $r2_name: $([[ -n "$r2_found" ]] && echo exists || echo missing)"

if [[ -z "$d1_id" || -z "$kv_id" || -z "$r2_found" ]]; then
	confirm "Create what is missing in $TARGET_ACCOUNT?"
fi
if [[ -z "$d1_id" ]]; then
	cf d1 create --name "$d1_name" ${jurisdiction:+--jurisdiction "$jurisdiction"}
	d1_id=$(helper find d1 "$d1_name")
fi
if [[ -z "$kv_id" ]]; then
	cf kv namespaces create --title "$kv_title" ${jurisdiction:+--jurisdiction "$jurisdiction"}
	kv_id=$(helper find kv "$kv_title")
fi
if [[ -z "$r2_found" ]]; then
	cf r2 buckets create --name "$r2_name" ${jurisdiction:+--cf-r2-jurisdiction "$jurisdiction"}
fi
[[ -n "$d1_id" && -n "$kv_id" ]] || die "Cloudflare does not list the new D1 or KV yet; re-run this script"

echo
scripts/deploy/06-pin-config.sh "$d1_id" "$kv_id"
