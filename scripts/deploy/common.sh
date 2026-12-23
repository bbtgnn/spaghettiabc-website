#!/usr/bin/env bash
# Shared helpers for the deploy companion scripts.
# Source this file; do not run it.

set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
cd "$ROOT"

die() {
	echo "error: $*" >&2
	exit 1
}

need_cmd() {
	command -v "$1" >/dev/null 2>&1 || die "missing command: $1"
}

need_cmd mise
NODE_BIN=$(mise which node) || die "mise cannot provide the pinned Node; run scripts/deploy/01-login.sh"
export PATH="$(dirname "$NODE_BIN"):$PATH"

need_local_cli() {
	[[ -x "$ROOT/node_modules/.bin/$1" ]] || die "missing local $1; run scripts/deploy/01-login.sh"
}

helper() {
	node "$ROOT/scripts/deploy/helpers.mjs" "$@"
}

# cloudflare.config.ts throws without a mode, and only staging is provisioned.
cf() {
	need_local_cli cf
	"$ROOT/node_modules/.bin/cf" --mode staging "$@"
}

emdash() {
	need_local_cli emdash
	"$ROOT/node_modules/.bin/emdash" "$@"
}

confirm() {
	local prompt=$1
	local reply
	[[ -t 0 ]] || die "refusing to continue without a terminal confirmation: $prompt"
	read -r -p "$prompt [y/N] " reply
	[[ "$reply" == "y" || "$reply" == "Y" ]] || die "stopped"
}

ensure_env_file() {
	if [[ ! -f .env ]]; then
		cp .env.example .env
		chmod 600 .env
		echo "Created .env from .env.example"
	fi
}

# The value goes through stdin: arguments are visible to other local processes.
save_env_key() {
	ensure_env_file
	printf '%s' "$2" | helper env-set "$1"
	export "$1=$2"
}

# .env wins over the shell, so a forgotten export cannot retarget a script.
load_env_key() {
	local key=$1
	local from_shell=${!key:-}
	local value
	value=$(helper env-get "$key")
	if [[ -n "$value" ]]; then
		if [[ -n "$from_shell" && "$from_shell" != "$value" ]]; then
			echo "note: using $key from .env, not the different value exported in this shell" >&2
		fi
		export "$key=$value"
	elif [[ -n "$from_shell" ]]; then
		echo "note: $key is not in .env; using the value exported in this shell" >&2
	fi
}

prompt_token() {
	local value
	[[ -t 0 ]] || die "put CLOUDFLARE_API_TOKEN in .env, then re-run this script"
	echo "Paste the Cloudflare API token. Input is hidden and written to .env."
	read -r -s -p "Cloudflare API token: " value
	echo
	[[ -n "$value" ]] || die "CLOUDFLARE_API_TOKEN is empty"
	save_env_key CLOUDFLARE_API_TOKEN "$value"
	echo "Saved CLOUDFLARE_API_TOKEN to .env"
}

# Prints the chosen account id. Asks when the login can reach more than one.
select_account() {
	need_local_cli cf
	local accounts count choice
	accounts=$(helper accounts)
	[[ -n "$accounts" ]] || die "these credentials list no accounts; set CLOUDFLARE_ACCOUNT_ID in .env by hand"
	count=$(printf '%s\n' "$accounts" | wc -l | tr -d ' ')
	choice=1
	if [[ "$count" -gt 1 ]]; then
		[[ -t 0 ]] || die "this login has $count accounts; set CLOUDFLARE_ACCOUNT_ID in .env"
		echo "This login has $count accounts:" >&2
		printf '%s\n' "$accounts" | awk -F '\t' '{ printf "  %d) %s  %s\n", NR, $2, $1 }' >&2
		read -r -p "Which one hosts staging? [1-$count] " choice
		[[ "$choice" =~ ^[0-9]+$ && "$choice" -ge 1 && "$choice" -le "$count" ]] || die "not a listed account: $choice"
	fi
	printf '%s\n' "$accounts" | sed -n "${choice}p" | cut -f 1
}

# Credentials for every script that talks to Cloudflare. Prints the account it will act on,
# and stops if the token cannot reach it.
load_cloudflare_env() {
	need_local_cli cf
	ensure_env_file
	load_env_key CLOUDFLARE_ACCOUNT_ID
	load_env_key CLOUDFLARE_API_TOKEN
	[[ -n "${CLOUDFLARE_ACCOUNT_ID:-}" ]] || die "no CLOUDFLARE_ACCOUNT_ID in .env; run scripts/deploy/01-login.sh"
	[[ -n "${CLOUDFLARE_API_TOKEN:-}" ]] || die "no CLOUDFLARE_API_TOKEN in .env; run scripts/deploy/02-credentials.sh"
	TARGET_ACCOUNT=$(helper account-label "$CLOUDFLARE_ACCOUNT_ID")
	echo "Cloudflare account: $TARGET_ACCOUNT"
}

staging_migrate() {
	local d1_id
	d1_id=$(helper config d1)
	emdash migrate "$@" \
		--cloudflare-config cloudflare.config.ts \
		--cloudflare-mode staging \
		--account-id "$CLOUDFLARE_ACCOUNT_ID" \
		--d1 "$d1_id"
}

github_repo() {
	need_cmd gh
	if [[ -n "${GITHUB_REPO:-}" ]]; then
		printf '%s\n' "$GITHUB_REPO"
	else
		gh repo view --json nameWithOwner -q .nameWithOwner
	fi
}
