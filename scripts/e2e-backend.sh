#!/usr/bin/env bash
# The LOCAL backends for e2e and contract tests. Free and offline: every model call goes to the fake
# OpenAI server on 127.0.0.1:4010 (chat via OPENAI_BASE_URL, import extraction via OPENROUTER_BASE_URL,
# a backend seam that only works on loopback). Voice endpoints get a dummy key and are faked client-side.
#
# Two lanes, fixed ports, one machine-wide lock (~/.buna/web-e2e.lock). Every command but `status` and
# `assert-safe` runs holding it: inside a locked run (the package.json e2e scripts) it is already held;
# from anywhere else the command takes it, waiting for another worktree's run to finish first.
#
#   seeded   long-lived anonymous backend on 127.0.0.1:3210/3211 (watch mode on the backend worktree),
#            web dev origin http://localhost:5173. Reset per full run, then claimed and seeded.
#   pristine a brand-new throwaway backend on 127.0.0.1:3310/3311 per spec (raw backend binary, own
#            sqlite + storage under $STATE/pristine, pushed in self-hosted mode), web origin
#            http://localhost:5174. Never seeded. Deleted by pristine-down.
#
#   scripts/e2e-backend.sh up               start fake model + seeded backend (watch mode), set env
#   scripts/e2e-backend.sh reset            seeded lane: wipe its data, restart, push, env (fresh instance)
#   scripts/e2e-backend.sh env              (re)apply the seeded env (idempotent; secrets generated, never shown)
#   scripts/e2e-backend.sh rotate-secrets   new BETTER_AUTH_SECRET + reviewer password on the seeded lane
#   scripts/e2e-backend.sh push             one-shot push to the seeded backend
#   scripts/e2e-backend.sh run fn [json]    convex run on the seeded backend
#   scripts/e2e-backend.sh pristine-up      fresh pristine backend (wipes any previous one), pushed + env
#   scripts/e2e-backend.sh pristine-run fn [json]
#   scripts/e2e-backend.sh pristine-down    stop it and delete its data (also what a failed or
#                                           interrupted pristine-up or proof does before it exits)
#   scripts/e2e-backend.sh assert-safe seeded|pristine
#                                           exit 0 only if the lane is loopback, every provider key on it
#                                           is a fake value, paid providers are unset, OPENAI_BASE_URL is
#                                           the fake server and scheduled agent work is off. Prints names,
#                                           never values.
#   scripts/e2e-backend.sh proof            on a fresh pristine backend: mint, claim, sign in, one fake
#                                           chat turn with a receipt, one fake import saved, then down
#   scripts/e2e-backend.sh with-lock CMD... run CMD holding ~/.buna/web-e2e.lock (serialises e2e runs
#                                           across worktrees; every package.json e2e script uses it)
#   scripts/e2e-backend.sh status | down
#
# The seeded deployment's state lives in $BACKEND_DIR/.convex/local (git-ignored), never in the main
# buna-agent checkout. The guard refuses to run if $BACKEND_DIR/.env.local names anything but an
# anonymous local deployment.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/convex-guard.sh
source "$here/lib/convex-guard.sh"
guard_clean_env

# ── the machine-wide lock ───────────────────────────────────────────────────────────────────────
# lockf (flock) on a file that is never removed (-k: removing it would let a second holder lock a new
# file while the first still holds the old one). The holder writes a random token next to it and
# exports it, so a command started inside the run can prove it is inside: the lock is taken AND its
# token is the one this process inherited. A stale or copied token alone proves nothing.
LOCK="$HOME/.buna/web-e2e.lock"
LOCK_WAIT_SECONDS=3600

# lockf on macOS; flock (util-linux) on Linux, which has no lockf. Neither removes the file.
if command -v lockf >/dev/null; then
	lock_free() { lockf -k -s -t 0 "$LOCK" true; }
	exec_locked() { exec lockf -k -t "$LOCK_WAIT_SECONDS" "$LOCK" "$@"; }
else
	lock_free() { flock -n "$LOCK" true; }
	exec_locked() { exec flock -w "$LOCK_WAIT_SECONDS" "$LOCK" "$@"; }
fi

lock_held() {
	[[ -n "${BUNA_E2E_LOCK_TOKEN:-}" && -f "$LOCK.owner" ]] || return 1
	[[ "$(cat "$LOCK.owner")" == "$BUNA_E2E_LOCK_TOKEN" ]] || return 1
	! lock_free
}

# with_lock CMD...: replace this process with CMD run under the lock (no-op wrapper when held).
with_lock() {
	lock_held && exec "$@"
	mkdir -p "$(dirname "$LOCK")"
	lock_free || echo "e2e-backend: another e2e run holds $LOCK; waiting for it…" >&2
	BUNA_E2E_LOCK_TOKEN="$(openssl rand -hex 16)"
	export BUNA_E2E_LOCK_TOKEN
	exec_locked \
		bash -c 'printf %s "$BUNA_E2E_LOCK_TOKEN" >"$0.owner" && exec "$@"' "$LOCK" "$@"
}

case "${1:-status}" in
status | assert-safe | with-lock) ;;
*) lock_held || with_lock bash "$here/e2e-backend.sh" "$@" ;;
esac

STATE="$BACKEND_DIR/.convex/web-e2e"
mkdir -p "$STATE"
FAKE_PORT="${FAKE_OPENAI_PORT:-4010}"
CLOUD="http://127.0.0.1:3210"
SITE="http://127.0.0.1:3211"
SEEDED_ORIGIN="http://localhost:5173"
PRISTINE_CLOUD="http://127.0.0.1:3310"
PRISTINE_SITE="http://127.0.0.1:3311"
PRISTINE_ORIGIN="http://localhost:5174"
PRISTINE_DIR="$STATE/pristine"

# The env every local lane gets. Fake keys make any stray paid call fail instead of spend.
lane_env() { # origin
	printf '%s\n' "SITE_URL=$1" "BUNA_WEB_ORIGINS=$1" BUNA_EDITION=self_host BUNA_INAPP_AGENT=1 \
		BUNA_AGENT_UNMETERED=1 OPENROUTER_API_KEY=fake-local BUNA_AGENT_PROVIDER=openai OPENAI_API_KEY=fake-local \
		"OPENAI_BASE_URL=http://127.0.0.1:$FAKE_PORT/v1" "OPENROUTER_BASE_URL=http://127.0.0.1:$FAKE_PORT/v1" \
		BUNA_TEXT_MODEL=fake-model BUNA_SCHEDULED_AGENT_WORK=off "BUNA_APP_URL=$1"
}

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

# Before the first CLI write of this run: the CLI must resolve the local deployment to $CLOUD.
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

start_fake() {
	if ! curl -s -o /dev/null "http://127.0.0.1:$FAKE_PORT/health"; then
		FAKE_OPENAI_LOG="$STATE/fake-openai.log.jsonl" nohup bun "$here/fake-openai.ts" --port "$FAKE_PORT" </dev/null >"$STATE/fake-openai.out" 2>&1 &
		echo $! >"$STATE/fake-openai.pid"
		wait_for "http://127.0.0.1:$FAKE_PORT/health" 15 || guard_die "fake OpenAI server did not start (see $STATE/fake-openai.out)"
	fi
}

# lane_cloud / lane_admin_key: where a lane's backend is and its admin key (loopback backends only;
# the key is read into memory, never printed).
lane_cloud() { [[ "$1" == pristine ]] && printf %s "$PRISTINE_CLOUD" || printf %s "$CLOUD"; }
lane_admin_key() {
	if [[ "$1" == pristine ]]; then
		pristine_admin_key
	else
		local_deployment
		[[ -n "$LOCAL_DEPLOYMENT" ]] || guard_die "no local deployment yet; run: scripts/e2e-backend.sh up"
		python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["adminKey"])' \
			"$BACKEND_DIR/.convex/local/default/config.json"
	fi
}

# set_lane_env <lane> <origin>: one admin call with the whole lane env. Secrets are generated
# when missing (or always, with ROTATE=1) and never shown.
set_lane_env() {
	local lane="$1" origin="$2" extra="" name key
	key="$(lane_admin_key "$lane")" || guard_die "no admin key for the $lane lane"
	for name in BETTER_AUTH_SECRET BUNA_REVIEWER_PASSWORD; do
		if [[ -n "${ROTATE:-}" || -z "$(env_value "$lane" "$name")" ]]; then
			extra+="$name=$(openssl rand -hex 24)"$'\n'
		fi
	done
	(lane_env "$origin"; printf %s "$extra") | python3 -c '
import json,sys
print(json.dumps({"changes":[{"name":l.split("=",1)[0],"value":l.split("=",1)[1]} for l in sys.stdin.read().splitlines() if l]}))' |
		curl -sf -X POST "$(lane_cloud "$lane")/api/update_environment_variables" \
			-H "Authorization: Convex $key" -H "Content-Type: application/json" \
			--data-binary @- >/dev/null || guard_die "setting the $lane env failed"
	extra=""
	key=""
}

apply_env() {
	set_lane_env seeded "$SEEDED_ORIGIN"
	echo "e2e-backend: seeded env applied (secrets generated when missing, not shown)"
}

seeded_up() {
	local_deployment
	start_fake
	if ! curl -s -o /dev/null "$CLOUD/version"; then
		guard_check_local_only
		: >"$STATE/convex-dev.out"
		# Detach fully: the watcher must not hold this script's stdout, or a caller reading it (the
		# Playwright global setup, a pipe) waits for the watcher to exit, i.e. forever.
		(
			cd "$BACKEND_DIR" || exit 1
			CONVEX_AGENT_MODE=anonymous exec nohup bunx convex dev --typecheck disable --tail-logs disable
		) </dev/null >"$STATE/convex-dev.out" 2>&1 &
		echo $! >"$STATE/convex-dev.pid"
		for _ in $(seq 1 180); do
			grep -q "Convex functions ready" "$STATE/convex-dev.out" 2>/dev/null && break
			grep -qE "✖|ERROR" "$STATE/convex-dev.out" 2>/dev/null && break
			sleep 1
		done
		grep -q "Convex functions ready" "$STATE/convex-dev.out" || guard_die "local backend not ready (see $STATE/convex-dev.out)"
	fi
	local_deployment
	apply_env
	echo "e2e-backend: up (cloud $CLOUD, site $SITE, fake model :$FAKE_PORT)"
}

seeded_down() {
	# Every watcher on this worktree (an earlier `up` may have left one behind), then its backend.
	pkill -f "$BACKEND_DIR/node_modules/.bin/convex dev" 2>/dev/null || true
	rm -f "$STATE/convex-dev.pid"
	pkill -f "convex-local-backend --port 3210" 2>/dev/null || true
	for _ in $(seq 1 20); do curl -s -o /dev/null "$CLOUD/version" || return 0; sleep 0.5; done
	guard_die "seeded backend still answering on $CLOUD after stop"
}

# ── pristine lane ───────────────────────────────────────────────────────────────────────────────

backend_binary() {
	local bin
	bin="$(ls -d "$HOME"/.cache/convex/binaries/precompiled-*/convex-local-backend 2>/dev/null | sort | tail -1)"
	[[ -x "$bin" ]] || guard_die "no convex-local-backend binary in ~/.cache/convex/binaries (run scripts/e2e-backend.sh up once)"
	printf %s "$bin"
}

# The admin file of the current pristine backend, checked whole on every use: exactly the loopback
# URL and one admin key (guard_check_self_hosted_envfile). A second URL, a deploy key or a deployment
# name in it would retarget the CLI, so any of them stops the script.
PRISTINE_ENVFILE="$PRISTINE_DIR/admin.env"
pristine_check_envfile() {
	[[ -f "$PRISTINE_ENVFILE" ]] || guard_die "no pristine backend; run: scripts/e2e-backend.sh pristine-up"
	guard_check_self_hosted_envfile "$PRISTINE_ENVFILE" "$PRISTINE_CLOUD"
}

pristine_admin_key() {
	pristine_check_envfile
	sed -nE 's/^CONVEX_SELF_HOSTED_ADMIN_KEY=(.+)$/\1/p' "$PRISTINE_ENVFILE"
}

# The seeded lane's $BACKEND_DIR/.env.local, around a pristine CLI call: `convex dev` rewrites it to
# name the backend it just pushed to, which pristine-down then deletes. It is put back exactly as it
# was (content, empty, or absent) after the call, and by on_exit if the script stops mid-call.
ENVLOCAL="$BACKEND_DIR/.env.local"
ENVLOCAL_SAVED="" # while a call is in flight: a copy of the file, or "absent"
envlocal_save() {
	if [[ -f "$ENVLOCAL" ]]; then
		ENVLOCAL_SAVED="$(mktemp "$STATE/env.local.XXXXXX")"
		cp -p "$ENVLOCAL" "$ENVLOCAL_SAVED"
	else
		ENVLOCAL_SAVED=absent
	fi
}
envlocal_restore() {
	case "$ENVLOCAL_SAVED" in
	"") return 0 ;;
	absent) rm -f "$ENVLOCAL" ;;
	*) cp -p "$ENVLOCAL_SAVED" "$ENVLOCAL" && rm -f "$ENVLOCAL_SAVED" ;;
	esac
	ENVLOCAL_SAVED=""
}

# Convex CLI against the pristine backend. Every call re-checks the admin file, and every call but the
# read-only `function-spec` first proves the CLI resolves that file to $PRISTINE_CLOUD.
pconvex() {
	guard_check_args "$@"
	pristine_check_envfile
	[[ "${1:-}" == function-spec ]] || pristine_verify_target
	local rc=0
	envlocal_save
	(cd "$BACKEND_DIR" && env -u CONVEX_DEPLOYMENT -u CONVEX_AGENT_MODE bunx convex "$@" --env-file "$PRISTINE_ENVFILE") || rc=$?
	envlocal_restore
	return "$rc"
}

pristine_verify_target() {
	local target
	target="$(pconvex function-spec 2>/dev/null | python3 -c 'import sys,json; print(json.load(sys.stdin).get("url",""))' 2>/dev/null)" || true
	[[ "$target" == "$PRISTINE_CLOUD" ]] || guard_die "the CLI resolved the pristine target to '${target:-<nothing>}', not $PRISTINE_CLOUD"
}

pristine_down() {
	[[ -f "$PRISTINE_DIR/backend.pid" ]] && kill "$(cat "$PRISTINE_DIR/backend.pid")" 2>/dev/null || true
	pkill -f "convex-local-backend --port 3310" 2>/dev/null || true
	for _ in $(seq 1 20); do curl -s -o /dev/null "$PRISTINE_CLOUD/version" || break; sleep 0.5; done
	curl -s -o /dev/null "$PRISTINE_CLOUD/version" && guard_die "pristine backend still answering on $PRISTINE_CLOUD"
	rm -rf "$PRISTINE_DIR"
}

# Set while a pristine backend this process started must not outlive it: a failed or interrupted
# pristine-up, and the whole of `proof`. The EXIT trap below stops it and deletes its data, after
# putting back the seeded lane's .env.local if a CLI call was cut short.
PRISTINE_TEARDOWN=""
on_exit() {
	envlocal_restore || echo "e2e-backend: could not restore $ENVLOCAL (copy kept in $STATE)" >&2
	[[ -n "$PRISTINE_TEARDOWN" ]] || return 0
	PRISTINE_TEARDOWN=""
	(pristine_down) || echo "e2e-backend: could not stop the pristine backend; run: scripts/e2e-backend.sh pristine-down" >&2
}
trap on_exit EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

pristine_up() {
	PRISTINE_TEARDOWN=1
	start_fake
	pristine_down
	mkdir -p "$PRISTINE_DIR"
	chmod 700 "$PRISTINE_DIR"
	local bin name secret key
	bin="$(backend_binary)"
	name="pristine-$(date +%s)-$RANDOM"
	secret="$(openssl rand -hex 32)"
	key="$("$bin" keygen admin-key --instance-name "$name" --instance-secret "$secret")"
	umask 077
	printf 'CONVEX_SELF_HOSTED_URL=%s\nCONVEX_SELF_HOSTED_ADMIN_KEY=%s\n' "$PRISTINE_CLOUD" "$key" >"$PRISTINE_DIR/admin.env"
	# Node on PATH: the backend runs "use node" actions with it.
	nohup "$bin" --interface 127.0.0.1 --port 3310 --site-proxy-port 3311 --instance-name "$name" --instance-secret "$secret" \
		--local-storage "$PRISTINE_DIR/storage" --disable-beacon "$PRISTINE_DIR/db.sqlite3" \
		>"$STATE/pristine-backend.out" 2>&1 </dev/null &
	echo $! >"$PRISTINE_DIR/backend.pid"
	unset secret
	wait_for "$PRISTINE_CLOUD/version" 30 || guard_die "pristine backend did not start (see $STATE/pristine-backend.out)"
	# The push log lives outside $PRISTINE_DIR so a failed push can still be read after the teardown.
	pconvex dev --once --codegen disable --typecheck disable --tail-logs disable </dev/null >"$STATE/pristine-push.out" 2>&1 ||
		guard_die "push to the pristine backend failed (see $STATE/pristine-push.out)"
	set_lane_env pristine "$PRISTINE_ORIGIN"
	PRISTINE_TEARDOWN="" # up and pushed: from here on it is the caller's to stop (pristine-down)
	echo "e2e-backend: pristine up (cloud $PRISTINE_CLOUD, site $PRISTINE_SITE, origin $PRISTINE_ORIGIN)"
}

# ── safety check (global-setup calls this; prints names only) ──────────────────────────────────

# env_value <lane> <NAME>: one value from the lane's backend, for comparison inside this script only.
env_value() {
	local lane="$1" name="$2" key
	key="$(lane_admin_key "$lane")" || guard_die "no admin key for the $lane lane"
	curl -sf -X POST "$(lane_cloud "$lane")/api/query" -H "Authorization: Convex $key" \
		-H "Content-Type: application/json" \
		-d "{\"path\":\"_system/cli/queryEnvironmentVariables:get\",\"args\":{\"name\":\"$name\"},\"format\":\"json\"}" |
		python3 -c 'import json,sys; v=(json.load(sys.stdin).get("value") or {}); print(v.get("value","") if isinstance(v,dict) else "")'
}

assert_safe() {
	local lane="${1:-}" problems=() v name
	case "$lane" in
	seeded) curl -s -o /dev/null "$CLOUD/version" || guard_die "seeded backend is not running on $CLOUD"; local_deployment ;;
	pristine) curl -s -o /dev/null "$PRISTINE_CLOUD/version" || guard_die "pristine backend is not running on $PRISTINE_CLOUD" ;;
	*) guard_die "assert-safe seeded|pristine" ;;
	esac
	for name in OPENROUTER_API_KEY OPENAI_API_KEY; do
		v="$(env_value "$lane" "$name")"
		[[ "$v" == fake* ]] || problems+=("$name is not a fake value")
	done
	for name in TAVILY_API_KEY RESEND_API_KEY POLAR_ACCESS_TOKEN POLAR_WEBHOOK_SECRET FIRECRAWL_API_KEY DEEPGRAM_API_KEY; do
		v="$(env_value "$lane" "$name")"
		[[ -z "$v" ]] || problems+=("$name is set")
	done
	v="$(env_value "$lane" OPENAI_BASE_URL)"
	[[ "$v" == "http://127.0.0.1:$FAKE_PORT/v1" ]] || problems+=("OPENAI_BASE_URL is not the fake server")
	v="$(env_value "$lane" OPENROUTER_BASE_URL)"
	[[ "$v" == "http://127.0.0.1:$FAKE_PORT/v1" ]] || problems+=("OPENROUTER_BASE_URL is not the fake server")
	v="$(env_value "$lane" BUNA_SCHEDULED_AGENT_WORK)"
	[[ "$v" == off ]] || problems+=("BUNA_SCHEDULED_AGENT_WORK is not off")
	unset v
	curl -s -o /dev/null "http://127.0.0.1:$FAKE_PORT/health" || problems+=("the fake model is not running on :$FAKE_PORT")
	if ((${#problems[@]})); then
		local joined
		joined="$(printf '%s; ' "${problems[@]}")"
		echo "e2e-backend: UNSAFE $lane lane: ${joined%; }" >&2
		exit 65
	fi
	echo "e2e-backend: $lane lane is safe (loopback, fake keys, no paid providers, scheduled work off)"
}

case "${1:-status}" in
up) seeded_up ;;
reset)
	seeded_down
	# The anonymous deployment keeps its name and keys; its data goes.
	rm -rf "$BACKEND_DIR/.convex/local/default/convex_local_backend.sqlite3" "$BACKEND_DIR/.convex/local/default/convex_local_storage"
	seeded_up
	echo "e2e-backend: seeded lane reset to a fresh instance"
	;;
env) apply_env ;;
rotate-secrets)
	ROTATE=1 set_lane_env seeded "$SEEDED_ORIGIN"
	echo "e2e-backend: seeded secrets rotated (not shown)"
	;;
push) lconvex dev --once --typecheck disable --tail-logs disable </dev/null ;;
run)
	fnargs="${3:-}"
	[[ -n "$fnargs" ]] || fnargs='{}'
	lconvex run "$2" "$fnargs"
	;;
pristine-up) pristine_up ;;
pristine-run)
	fnargs="${3:-}"
	[[ -n "$fnargs" ]] || fnargs='{}'
	pconvex run "$2" "$fnargs"
	;;
pristine-down)
	pristine_down
	echo "e2e-backend: pristine down (data deleted)"
	;;
assert-safe) assert_safe "${2:-}" ;;
status)
	local_deployment
	echo "seeded deployment: ${LOCAL_DEPLOYMENT:-<none yet>}"
	curl -s -o /dev/null -w "seeded backend %{http_code}\n" "$CLOUD/version" || echo "seeded backend down"
	curl -s -o /dev/null -w "pristine backend %{http_code}\n" "$PRISTINE_CLOUD/version" || echo "pristine backend down"
	curl -s -o /dev/null -w "fake model %{http_code}\n" "http://127.0.0.1:$FAKE_PORT/health" || echo "fake model down"
	;;
down)
	seeded_down
	pristine_down
	[[ -f "$STATE/fake-openai.pid" ]] && kill "$(cat "$STATE/fake-openai.pid")" 2>/dev/null || true
	rm -f "$STATE/fake-openai.pid"
	echo "e2e-backend: down"
	;;
proof)
	pristine_up
	PRISTINE_TEARDOWN=1 # pristine_up clears it on success; the proof's backend never outlives it
	assert_safe pristine
	bun "$here/e2e-proof.ts"
	;;
with-lock)
	shift
	[[ $# -gt 0 ]] || guard_die "with-lock CMD..."
	with_lock "$@"
	;;
*) guard_die "unknown command '$1'" ;;
esac
