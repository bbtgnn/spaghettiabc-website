#!/usr/bin/env bash
# Create missing staging D1, KV, and R2, then pin the live IDs in cloudflare.config.ts.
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
confirm "Create missing staging storage on this account if needed?" || die "stopped"

find_named() {
	local payload=$1
	local key=$2
	local name=$3
	local parsed
	parsed=$(cf_payload "$payload")
	RESULT="$parsed" KEY="$key" NAME="$name" python3 - <<'PY'
import json, os, sys
rows = json.loads(os.environ["RESULT"])
if isinstance(rows, dict):
    rows = rows.get("buckets") or rows.get("items") or rows.get("namespaces") or []
key = os.environ["KEY"]
name = os.environ["NAME"]
for row in rows or []:
    if str(row.get(key, "")) == name:
        json.dump(row, sys.stdout)
        break
PY
}

id_of() {
	ROW="$1" python3 - <<'PY'
import json, os
row = json.loads(os.environ["ROW"] or "null")
if not row:
    raise SystemExit(0)
print(row.get("uuid") or row.get("id") or row.get("name") or "")
PY
}

echo "== D1 =="
d1_list=$(cf_json d1 list --fields uuid,name,jurisdiction)
d1_row=$(find_named "$d1_list" name "$d1_name" || true)
if [[ -z "$d1_row" ]]; then
	echo "Creating D1 $d1_name"
	if [[ -n "$jurisdiction" ]]; then
		cf d1 create --name "$d1_name" --jurisdiction "$jurisdiction"
	else
		cf d1 create --name "$d1_name"
	fi
	d1_list=$(cf_json d1 list --fields uuid,name,jurisdiction)
	d1_row=$(find_named "$d1_list" name "$d1_name")
else
	echo "D1 $d1_name already exists"
fi
d1_id=$(id_of "$d1_row")
echo "D1 UUID: $d1_id"

echo
echo "== KV =="
kv_list=$(cf_json kv namespaces list)
kv_row=$(find_named "$kv_list" title "$kv_title" || true)
if [[ -z "$kv_row" ]]; then
	echo "Creating KV $kv_title"
	if [[ -n "$jurisdiction" ]]; then
		cf kv namespaces create --title "$kv_title" --jurisdiction "$jurisdiction"
	else
		cf kv namespaces create --title "$kv_title"
	fi
	kv_list=$(cf_json kv namespaces list)
	kv_row=$(find_named "$kv_list" title "$kv_title")
else
	echo "KV $kv_title already exists"
fi
kv_id=$(id_of "$kv_row")
echo "KV id: $kv_id"

echo
echo "== R2 =="
r2_default=$(cf_json r2 buckets list)
r2_eu=$(cf_json r2 buckets list --cf-r2-jurisdiction eu)
r2_default_row=$(find_named "$r2_default" name "$r2_name" || true)
r2_eu_row=$(find_named "$r2_eu" name "$r2_name" || true)
if [[ -n "$jurisdiction" ]]; then
	if [[ "$jurisdiction" == "eu" && -n "$r2_eu_row" ]]; then
		echo "R2 $r2_name already exists in jurisdiction eu"
	elif [[ "$jurisdiction" != "eu" ]]; then
		r2_jur=$(cf_json r2 buckets list --cf-r2-jurisdiction "$jurisdiction")
		r2_jur_row=$(find_named "$r2_jur" name "$r2_name" || true)
		if [[ -n "$r2_jur_row" ]]; then
			echo "R2 $r2_name already exists in jurisdiction $jurisdiction"
		else
			echo "Creating R2 $r2_name"
			cf r2 buckets create --name "$r2_name" --cf-r2-jurisdiction "$jurisdiction"
		fi
	elif [[ -n "$r2_default_row" ]]; then
		die "R2 $r2_name exists outside jurisdiction eu, and MEDIA asks for eu. Jurisdiction is create-time only."
	else
		echo "Creating R2 $r2_name"
		cf r2 buckets create --name "$r2_name" --cf-r2-jurisdiction eu
	fi
elif [[ -n "$r2_default_row" ]]; then
	echo "R2 $r2_name already exists"
elif [[ -n "$r2_eu_row" ]]; then
	echo "R2 $r2_name already exists in jurisdiction eu."
	echo "cloudflare.config.ts MEDIA has no jurisdiction, so the Worker cannot see that bucket until the binding sets jurisdiction: \"eu\"."
else
	echo "Creating R2 $r2_name"
	cf r2 buckets create --name "$r2_name"
fi

echo
scripts/deploy/05-pin-config.sh "$d1_id" "$kv_id"
