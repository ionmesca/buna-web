#!/usr/bin/env bash
# The ONLY way to touch the web preview backend (the dev deployment of the separate Convex
# project made for the web preview). Target comes from $BACKEND_DIR/.env.preview (git-ignored,
# written when the project was created); the guard refuses the shared dev and production
# deployments whatever that file says.
#
#   scripts/backend-preview.sh status                 deployment + URLs (no secrets)
#   scripts/backend-preview.sh push [fn ...]          push functions (convex dev --once), then
#                                                     verify the CLI hit this deployment and that
#                                                     each named function exists (fingerprint)
#   scripts/backend-preview.sh verify fn [fn ...]     fingerprint check only
#   scripts/backend-preview.sh run fn [json]          convex run
#   scripts/backend-preview.sh env-get NAME           one value (refuses secret-looking names)
#   scripts/backend-preview.sh env-set NAME VALUE     non-secret values only
#   scripts/backend-preview.sh env-set-secret NAME    value read from stdin, never echoed
#   scripts/backend-preview.sh env-gen-secret NAME    openssl rand -base64 32, never echoed
#
# Never: convex deploy, env list, --prod. Exit 64 = refused by the guard.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/convex-guard.sh
source "$here/lib/convex-guard.sh"
guard_clean_env

envfile="$BACKEND_DIR/.env.preview"
[[ -f "$envfile" ]] || guard_die "$envfile missing (preview project not created; see docs/self-host.md)"
DEPLOYMENT="$(sed -nE 's/^CONVEX_DEPLOYMENT=([^ #]+).*/\1/p' "$envfile" | head -1)"
CLOUD_URL="$(sed -nE 's/^CONVEX_URL=([^ #]+).*/\1/p' "$envfile" | head -1)"
SITE_URL_="$(sed -nE 's/^CONVEX_SITE_URL=([^ #]+).*/\1/p' "$envfile" | head -1)"
[[ "$DEPLOYMENT" =~ ^dev:[a-z]+-[a-z]+-[0-9]+$ ]] || guard_die "preview must be a cloud dev deployment, got '$DEPLOYMENT'"
NAME="${DEPLOYMENT#dev:}"
guard_check_name "$NAME"
[[ "$CLOUD_URL" == "https://$NAME.convex.cloud" ]] || guard_die "CONVEX_URL in $envfile does not match $NAME"

is_secret_name() { [[ "$1" =~ (KEY|SECRET|TOKEN|PASSWORD|PRIVATE) ]]; }

cmd="${1:-status}"
shift || true
case "$cmd" in
status)
	echo "deployment: $DEPLOYMENT"
	echo "cloud url:  $CLOUD_URL"
	echo "site url:   $SITE_URL_"
	;;
push)
	# `convex dev` rewrites $BACKEND_DIR/.env.local to whatever it just pushed to. That file belongs to
	# the local e2e backend, so keep a copy and put it back whatever the push does.
	envlocal="$BACKEND_DIR/.env.local"
	backup=""
	if [[ -f "$envlocal" ]]; then
		backup="$(mktemp)"
		cp "$envlocal" "$backup"
	fi
	restore_envlocal() { if [[ -n "$backup" ]]; then cp "$backup" "$envlocal" && rm -f "$backup"; else rm -f "$envlocal"; fi; }
	trap restore_envlocal EXIT
	guard_verify_url "$DEPLOYMENT" "$CLOUD_URL" # before the write, not only after
	guard_convex "$DEPLOYMENT" dev --once --typecheck disable --tail-logs disable </dev/null
	guard_verify_url "$DEPLOYMENT" "$CLOUD_URL"
	[[ $# -gt 0 ]] && "$0" verify "$@"
	echo "backend-preview: pushed to $DEPLOYMENT and verified by URL${1:+ and fingerprint}"
	;;
verify)
	[[ $# -gt 0 ]] || guard_die "verify needs at least one function identifier, e.g. selfHost:claimOwner"
	spec="$(guard_convex "$DEPLOYMENT" function-spec 2>/dev/null)"
	for fn in "$@"; do
		mod="${fn%%:*}"
		f="${fn#*:}"
		printf %s "$spec" | python3 -c 'import sys,json
mod,f=sys.argv[1],sys.argv[2]
ids={x.get("identifier","") for x in json.load(sys.stdin).get("functions",[])}
sys.exit(0 if f"{mod}.js:{f}" in ids else 1)' "$mod" "$f" || guard_die "fingerprint $fn not deployed on $DEPLOYMENT"
		echo "verified: $fn"
	done
	;;
run)
	[[ $# -ge 1 ]] || guard_die "run needs a function name"
	guard_verify_url "$DEPLOYMENT" "$CLOUD_URL"
	fnargs="${2:-}"
	[[ -n "$fnargs" ]] || fnargs='{}'
	guard_convex "$DEPLOYMENT" run "$1" "$fnargs"
	;;
env-get)
	[[ $# -eq 1 ]] || guard_die "env-get NAME"
	is_secret_name "$1" && guard_die "$1 looks secret; never read secrets back"
	guard_convex "$DEPLOYMENT" env get "$1"
	;;
env-set)
	[[ $# -eq 2 ]] || guard_die "env-set NAME VALUE"
	guard_verify_url "$DEPLOYMENT" "$CLOUD_URL"
	is_secret_name "$1" && guard_die "$1 looks secret; use env-set-secret (stdin) or env-gen-secret"
	guard_convex "$DEPLOYMENT" env set "$1" "$2" >/dev/null
	echo "set $1"
	;;
env-set-secret)
	[[ $# -eq 1 ]] || guard_die "env-set-secret NAME (value on stdin)"
	v="$(cat)" # read first: nothing else in this command may consume stdin
	[[ -n "$v" ]] || guard_die "empty value on stdin for $1"
	guard_verify_url "$DEPLOYMENT" "$CLOUD_URL" </dev/null
	# The CLI reads a piped value when none is given, so the secret never sits in an argument list
	# (where `ps` would show it). printf is a builtin: no process carries it either.
	printf %s "$v" | guard_convex "$DEPLOYMENT" env set "$1" >/dev/null 2>&1 || {
		unset v
		guard_die "setting $1 failed (output suppressed so the value cannot leak)"
	}
	unset v
	echo "set $1 (value not shown)"
	;;
env-gen-secret)
	[[ $# -eq 1 ]] || guard_die "env-gen-secret NAME"
	openssl rand -base64 32 | "$0" env-set-secret "$1"
	;;
*)
	guard_die "unknown command '$cmd' (see the header of this script)"
	;;
esac
