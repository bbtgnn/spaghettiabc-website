#!/usr/bin/env bash
# Shared helpers for the deploy companion scripts.
# Source this file; do not run it.

set -euo pipefail

if [[ -z "${DEPLOY_DIR:-}" ]]; then
	_deploy_src=${BASH_SOURCE[0]:-$0}
	DEPLOY_DIR=$(cd "$(dirname "$_deploy_src")" && pwd)
fi
ROOT=$(cd "$DEPLOY_DIR/../.." && pwd)
cd "$ROOT"

die() {
	echo "error: $*" >&2
	exit 1
}

need_cmd() {
	command -v "$1" >/dev/null 2>&1 || die "missing command: $1"
}

need_cmd mise
NODE_BIN=$(mise which node)
[[ -x "$NODE_BIN" ]] || die "mise could not resolve the Node pin in mise.toml"
export PATH="$(dirname "$NODE_BIN"):$PATH"

run() {
	mise exec -- "$@"
}

need_local_cli() {
	[[ -x "$ROOT/node_modules/.bin/$1" ]] || die "missing local $1; run scripts/deploy/01-login.sh"
}

cf() {
	need_local_cli cf
	local arg
	for arg in "$@"; do
		if [[ "$arg" == "--mode" ]]; then
			run npx --no-install cf "$@"
			return
		fi
	done
	# This repo's cloudflare.config.ts throws unless --mode is staging or production.
	run npx --no-install cf --mode staging "$@"
}

emdash() {
	need_local_cli emdash
	run npx --no-install emdash "$@"
}

confirm() {
	local prompt=$1
	local reply
	if [[ ! -t 0 ]]; then
		die "refusing to continue without a terminal confirmation: $prompt"
	fi
	read -r -p "$prompt [y/N] " reply
	[[ "$reply" == "y" || "$reply" == "Y" ]]
}

read_env_value() {
	local file=$1
	local key=$2
	[[ -f "$file" ]] || return 1
	python3 - "$file" "$key" <<'PY'
import pathlib, sys
path = pathlib.Path(sys.argv[1])
key = sys.argv[2]
for raw in path.read_text().splitlines():
    line = raw.strip()
    if not line or line.startswith("#") or not line.startswith(key + "="):
        continue
    value = line.split("=", 1)[1]
    if len(value) >= 2 and value[0] == value[-1] and value[0] in "'\"":
        value = value[1:-1]
    print(value)
    break
PY
}

write_env_value() {
	local file=$1
	local key=$2
	local value=$3
	python3 - "$file" "$key" "$value" <<'PY'
import pathlib, sys
path = pathlib.Path(sys.argv[1])
key = sys.argv[2]
value = sys.argv[3]
lines = path.read_text().splitlines() if path.exists() else []
out = []
written = False
for line in lines:
    stripped = line.strip()
    if stripped.startswith(key + "=") or stripped.startswith("# " + key + "="):
        if not written:
            out.append(f"{key}={value}")
            written = True
        continue
    out.append(line)
if not written:
    if out and out[-1] != "":
        out.append("")
    out.append(f"{key}={value}")
path.write_text("\n".join(out) + "\n")
path.chmod(0o600)
PY
}

ensure_env_file() {
	if [[ ! -f .env ]]; then
		cp .env.example .env
		chmod 600 .env
		echo "Created .env from .env.example"
	fi
}

load_env_key() {
	local key=$1
	local current=${!key:-}
	if [[ -n "$current" ]]; then
		return 0
	fi
	local value
	value=$(read_env_value .env "$key" || true)
	if [[ -n "$value" ]]; then
		export "$key=$value"
	fi
}

prompt_and_save() {
	local key=$1
	local prompt=$2
	local secret=${3:-}
	local value=""
	[[ -t 0 ]] || die "put $key in .env, then re-run this script"
	if [[ "$secret" == "secret" ]]; then
		read -r -s -p "$prompt" value
		echo
	else
		read -r -p "$prompt" value
	fi
	[[ -n "$value" ]] || die "$key is empty"
	ensure_env_file
	write_env_value .env "$key" "$value"
	export "$key=$value"
}

account_id_from_whoami() {
	cf_json auth whoami --json | python3 -c '
import json, sys
raw = sys.stdin.read()
start = raw.find("{")
data = json.loads(raw[start:])
accounts = data.get("accounts") or []
if not accounts:
    raise SystemExit("cf auth whoami returned no accounts; run scripts/deploy/01-login.sh")
print(accounts[0]["id"])
'
}

load_cloudflare_env() {
	ensure_env_file
	load_env_key CLOUDFLARE_ACCOUNT_ID
	load_env_key CLOUDFLARE_API_TOKEN
	load_env_key STAGING_URL

	if [[ -z "${CLOUDFLARE_ACCOUNT_ID:-}" ]]; then
		need_local_cli cf
		CLOUDFLARE_ACCOUNT_ID=$(account_id_from_whoami)
		write_env_value .env CLOUDFLARE_ACCOUNT_ID "$CLOUDFLARE_ACCOUNT_ID"
		export CLOUDFLARE_ACCOUNT_ID
		echo "Saved CLOUDFLARE_ACCOUNT_ID from cf auth whoami into .env"
	fi

	if [[ -z "${CLOUDFLARE_API_TOKEN:-}" ]]; then
		echo "CLOUDFLARE_API_TOKEN is missing from .env."
		echo "Create a token in the Cloudflare dashboard, then paste it here. It is stored in .env and not printed."
		prompt_and_save CLOUDFLARE_API_TOKEN "Cloudflare API token: " secret
	fi
}

cf_json() {
	cf "$@"
}

cf_payload() {
	PAYLOAD="$1" python3 - <<'PY'
import json, os, sys
raw = os.environ["PAYLOAD"]
lines = [line for line in raw.splitlines() if not line.startswith("result_info:")]
text = "\n".join(lines).strip()
if not text:
    sys.exit("cf output was empty")
try:
    data = json.loads(text)
except json.JSONDecodeError:
    start = min([i for i in (text.find("{"), text.find("[")) if i >= 0], default=-1)
    if start < 0:
        sys.exit("cf output was not JSON")
    data = json.loads(text[start:])
if isinstance(data, dict) and "result" in data:
    data = data["result"]
json.dump(data, sys.stdout)
PY
}

staging_field() {
	local field=$1
	FIELD="$field" python3 - <<'PY'
import os, pathlib, re
text = pathlib.Path("cloudflare.config.ts").read_text()
field = os.environ["FIELD"]
match = re.search(rf'const STAGING = \{{[\s\S]*?{field}: "([^"]+)"', text)
print(match.group(1) if match else "")
PY
}

media_jurisdiction() {
	python3 - <<'PY'
import pathlib, re
text = pathlib.Path("cloudflare.config.ts").read_text()
match = re.search(r'MEDIA:\s*bindings\.r2\(\{([^}]*)\}\)', text)
if not match:
    raise SystemExit(0)
inner = match.group(1)
jurisdiction = re.search(r'jurisdiction:\s*"([^"]+)"', inner)
print(jurisdiction.group(1) if jurisdiction else "")
PY
}

staging_url() {
	if [[ -n "${STAGING_URL:-}" ]]; then
		printf '%s\n' "$STAGING_URL"
		return
	fi
	local from_env
	from_env=$(read_env_value .env STAGING_URL || true)
	if [[ -n "$from_env" ]]; then
		printf '%s\n' "$from_env"
		return
	fi
	die "set STAGING_URL in .env to the staging Worker origin, no trailing slash"
}

github_repo() {
	if [[ -n "${GITHUB_REPO:-}" ]]; then
		printf '%s\n' "$GITHUB_REPO"
		return
	fi
	need_cmd gh
	gh repo view --json nameWithOwner -q .nameWithOwner
}
