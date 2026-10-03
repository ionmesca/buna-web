#!/usr/bin/env bash
# The LOCAL backend for e2e and contract tests: an anonymous Convex backend on 127.0.0.1:3210/3211
# running the web-v1 backend worktree, plus the fake OpenAI server on 127.0.0.1:4010. Free and
# offline: chat goes to the fake via OPENAI_BASE_URL, import extraction via OPENROUTER_BASE_URL
# (backend seam, loopback-only), voice endpoints get a dummy key and must be faked client-side.
#
#   scripts/e2e-backend.sh up       start fake model + local backend (watch mode), set env, wait ready
#   scripts/e2e-backend.sh env      (re)apply the local env (idempotent; secrets generated once, never shown)
#   scripts/e2e-backend.sh push     one-shot push of the worktree's functions to the local backend
#   scripts/e2e-backend.sh run fn [json]
#   scripts/e2e-backend.sh proof    sign in a local test user, one fake chat turn with a receipt,
#                                   one fake text import saved (reviewer account; claim replaces it later)
#   scripts/e2e-backend.sh status | down
#
# The local deployment's state lives in $BACKEND_DIR/.convex/local (git-ignored), never in the main
# buna-agent checkout. The guard refuses to run if $BACKEND_DIR/.env.local names anything but an
# anonymous local deployment.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/convex-guard.sh
source "$here/lib/convex-guard.sh"
guard_clean_env

STATE="$BACKEND_DIR/.convex/web-e2e"
mkdir -p "$STATE"
FAKE_PORT="${FAKE_OPENAI_PORT:-4010}"
WEB_ORIGIN="${WEB_ORIGIN:-http://localhost:5173}"
CLOUD="http://127.0.0.1:3210"
SITE="http://127.0.0.1:3211"

# Sets LOCAL_DEPLOYMENT from $BACKEND_DIR/.env.local (empty before the first `up`), or refuses.
LOCAL_DEPLOYMENT=""
local_deployment() {
	LOCAL_DEPLOYMENT=""
	[[ -f "$BACKEND_DIR/.env.local" ]] || return 0
	LOCAL_DEPLOYMENT="$(guard_dotenv_get "$BACKEND_DIR/.env.local" CONVEX_DEPLOYMENT)"
	[[ -n "$LOCAL_DEPLOYMENT" ]] || return 0
	[[ "$LOCAL_DEPLOYMENT" =~ ^anonymous:anonymous-[a-z0-9-]+$ ]] ||
		guard_die "$BACKEND_DIR/.env.local names '$LOCAL_DEPLOYMENT', not an anonymous local deployment"
	grep -q "^NEXT_PUBLIC_CONVEX_URL=$CLOUD\$" "$BACKEND_DIR/.env.local" || guard_die ".env.local is not on $CLOUD"
}

wait_for() { # url seconds
	for _ in $(seq 1 "$2"); do curl -s -o /dev/null "$1" && return 0; sleep 1; done
	return 1
}

# Before the first write of this run: the CLI must resolve the local deployment to $CLOUD.
VERIFIED=""
verify_local() {
	local_deployment
	[[ -n "$LOCAL_DEPLOYMENT" ]] || guard_die "no local deployment yet; run: scripts/e2e-backend.sh up"
	[[ -n "$VERIFIED" ]] || guard_verify_url "$LOCAL_DEPLOYMENT" "$CLOUD"
	VERIFIED=1
}

lconvex() {
	verify_local
	guard_convex "$LOCAL_DEPLOYMENT" "$@"
}

apply_env() {
	local kv
	# Validate the target here: the calls below silence their output, refusals included.
	verify_local
	for kv in "SITE_URL=$WEB_ORIGIN" "BUNA_WEB_ORIGINS=$WEB_ORIGIN" BUNA_INAPP_AGENT=1 BUNA_AGENT_UNMETERED=1 \
		OPENROUTER_API_KEY=fake-local BUNA_AGENT_PROVIDER=openai OPENAI_API_KEY=fake-local \
		"OPENAI_BASE_URL=http://127.0.0.1:$FAKE_PORT/v1" "OPENROUTER_BASE_URL=http://127.0.0.1:$FAKE_PORT/v1" \
		BUNA_TEXT_MODEL=fake-model BUNA_SCHEDULED_AGENT_WORK=off; do
		lconvex env set "${kv%%=*}" "${kv#*=}" >/dev/null 2>&1
	done
	local s
	for s in BETTER_AUTH_SECRET BUNA_REVIEWER_PASSWORD; do
		if [[ -z "$(lconvex env get "$s" 2>/dev/null)" ]]; then
			lconvex env set "$s" "$(openssl rand -hex 24)" >/dev/null 2>&1
		fi
	done
	echo "e2e-backend: local env applied (secrets generated once, not shown)"
}

case "${1:-status}" in
up)
	local_deployment
	if ! curl -s -o /dev/null "http://127.0.0.1:$FAKE_PORT/health"; then
		FAKE_OPENAI_LOG="$STATE/fake-openai.log.jsonl" nohup bun "$here/fake-openai.ts" --port "$FAKE_PORT" >"$STATE/fake-openai.out" 2>&1 &
		echo $! >"$STATE/fake-openai.pid"
		wait_for "http://127.0.0.1:$FAKE_PORT/health" 15 || guard_die "fake OpenAI server did not start (see $STATE/fake-openai.out)"
	fi
	if ! curl -s -o /dev/null "$CLOUD/version"; then
		guard_check_local_only
		(cd "$BACKEND_DIR" && CONVEX_AGENT_MODE=anonymous nohup bunx convex dev --typecheck disable --tail-logs disable </dev/null >"$STATE/convex-dev.out" 2>&1 &
			echo $! >"$STATE/convex-dev.pid")
		for _ in $(seq 1 180); do grep -q "Convex functions ready" "$STATE/convex-dev.out" 2>/dev/null && break; grep -qE "✖|ERROR" "$STATE/convex-dev.out" 2>/dev/null && break; sleep 1; done
		grep -q "Convex functions ready" "$STATE/convex-dev.out" || guard_die "local backend not ready (see $STATE/convex-dev.out)"
	fi
	local_deployment
	apply_env
	echo "e2e-backend: up (cloud $CLOUD, site $SITE, fake model :$FAKE_PORT)"
	;;
env) apply_env ;;
push) lconvex dev --once --typecheck disable --tail-logs disable </dev/null ;;
run)
	fnargs="${3:-}"
	[[ -n "$fnargs" ]] || fnargs='{}'
	lconvex run "$2" "$fnargs"
	;;
status)
	local_deployment
	echo "deployment: ${LOCAL_DEPLOYMENT:-<none yet>}"
	curl -s -o /dev/null -w "backend %{http_code}\n" "$CLOUD/version" || echo "backend down"
	curl -s -o /dev/null -w "fake model %{http_code}\n" "http://127.0.0.1:$FAKE_PORT/health" || echo "fake model down"
	;;
down)
	for p in convex-dev fake-openai; do
		[[ -f "$STATE/$p.pid" ]] && kill "$(cat "$STATE/$p.pid")" 2>/dev/null || true
		rm -f "$STATE/$p.pid"
	done
	pkill -f "convex-local-backend --port 3210" 2>/dev/null || true
	echo "e2e-backend: down"
	;;
proof)
	exec bun "$here/e2e-proof.ts"
	;;
*) guard_die "unknown command '$1'" ;;
esac
