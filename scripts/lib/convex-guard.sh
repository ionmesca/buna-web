#!/usr/bin/env bash
# Shared guard for every Convex CLI call the web repo makes (sourced by backend-preview.sh
# and e2e-backend.sh). It decides the ONE deployment a command may touch and refuses the rest.
#
# Refuses, always:
#   - the shared dev and the production deployments, matched by lib/denylist.ts, which holds no
#     name anyone can read. Without the maintainers' key (docs/maintaining.md) it cannot tell which
#     deployment is which, so every one but a local anonymous backend is refused
#   - any prod: deployment, any CONVEX_DEPLOY_KEY / CONVEX_DEPLOYMENT_TOKEN / self-hosted override,
#     in the environment or in the backend's .env.local / .env (the CLI reads both, with dotenv;
#     lib/dotenv-peek.ts parses them with the same grammar and never prints a secret value)
#   - `convex deploy`, `env list` (prints multiline secrets), and every caller-chosen deployment flag
#     (--prod, --deployment[=…], --deployment-name, --preview-name, --url, --admin-key, --env-file, …)
#   - a local backend's admin file (the one --env-file the scripts pass themselves) holding anything
#     but its loopback URL and one admin key (guard_check_self_hosted_envfile)
#
# Requires: BACKEND_DIR (default: the web-v1 backend worktree), bun, Node 22.

GUARD_LIB="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="${BACKEND_DIR:-$HOME/Developer/buna-agent-web}"
NODE22_BIN="${NODE22_BIN:-/opt/homebrew/opt/node@22/bin}"

guard_die() {
	echo "convex-guard: REFUSED: $*" >&2
	exit 64
}

# guard_check_name <deployment-name-without-prefix>
guard_check_name() {
	local name="$1" verdict
	[[ -n "$name" ]] || guard_die "empty deployment name"
	verdict="$(bun "$GUARD_LIB/denylist.ts" deployment "$name")" || guard_die "could not check deployment '$name'"
	case "$verdict" in
	allowed) return 0 ;;
	refused) guard_die "deployment '$name' is the shared dev or the production deployment" ;;
	esac
	[[ "$name" =~ ^anonymous-[a-z0-9-]+$ ]] ||
		guard_die "cannot tell whether '$name' is protected without BUNA_DENYLIST_KEY (docs/maintaining.md)"
}

# guard_check_args <args...>: refuse commands that could deploy prod or print secrets, and every
# flag that chooses a deployment, in either form (--flag value, --flag=value), wherever it appears:
# a function name or argument passed through `run` must not turn into an option.
GUARD_OWNED_FLAGS=(--deployment --dev-deployment --prod --preview-name --preview-create --url --admin-key
	--env-file --configure --team --project --cloud)
guard_check_args() {
	local joined=" $* " a flag
	[[ "$joined" == *" deploy "* ]] && guard_die "'convex deploy' always targets production; use push"
	[[ "$joined" == *" env list "* || "$joined" == *" env list" ]] && guard_die "'env list' prints secrets; use env-get NAME"
	for a in "$@"; do
		for flag in "${GUARD_OWNED_FLAGS[@]}"; do
			[[ "$a" == "$flag" || "$a" == "$flag="* || "$a" == "$flag-"* ]] &&
				guard_die "$flag chooses the deployment; only the guard does that"
		done
	done
	return 0
}

# guard_dotenv_get <file> <NAME>: what dotenv loads for a NON-SECRET name (CONVEX_DEPLOYMENT, …).
guard_dotenv_get() { bun "$GUARD_LIB/dotenv-peek.ts" get "$1" "$2"; }

# guard_check_env_files: the Convex CLI loads $BACKEND_DIR/.env.local and .env (without overriding the
# environment) and lets a deploy key found there win over the CONVEX_DEPLOYMENT the guard sets. Refuse
# when either file gives a deploy key, a deployment token, a self-hosted target or an access token a
# non-empty value, or names a prod:, shared dev or production deployment.
guard_check_env_files() {
	local f found deployment
	for f in "$BACKEND_DIR/.env.local" "$BACKEND_DIR/.env"; do
		[[ -f "$f" ]] || continue
		found="$(bun "$GUARD_LIB/dotenv-peek.ts" set "$f" CONVEX_DEPLOY_KEY CONVEX_DEPLOYMENT_TOKEN \
			CONVEX_SELF_HOSTED_URL CONVEX_SELF_HOSTED_ADMIN_KEY CONVEX_OVERRIDE_ACCESS_TOKEN)" ||
			guard_die "could not read $f"
		[[ -z "$found" ]] ||
			guard_die "$f sets $(echo $found), which the Convex CLI would prefer over the guard's target"
		deployment="$(guard_dotenv_get "$f" CONVEX_DEPLOYMENT)" || guard_die "could not read $f"
		[[ -z "$deployment" ]] && continue
		[[ "$deployment" != prod:* ]] || guard_die "$f names a prod: deployment"
		guard_check_name "${deployment#*:}"
	done
	return 0
}

# guard_check_local_only: before starting a local backend with no target given (convex dev in
# anonymous mode), every CONVEX_DEPLOYMENT the CLI could read must be an anonymous local one.
guard_check_local_only() {
	local f deployment
	guard_check_env_files
	for f in "$BACKEND_DIR/.env.local" "$BACKEND_DIR/.env"; do
		[[ -f "$f" ]] || continue
		deployment="$(guard_dotenv_get "$f" CONVEX_DEPLOYMENT)" || guard_die "could not read $f"
		[[ -z "$deployment" || "$deployment" =~ ^anonymous:anonymous-[a-z0-9-]+$ ]] ||
			guard_die "$f names '$deployment'; a local backend starts only from an anonymous deployment"
	done
	return 0
}

# guard_check_self_hosted_envfile <file> <expected-loopback-url>: the admin file of a throwaway local
# backend, which the CLI reads with --env-file. dotenv lets the last assignment win and a deploy key
# beats the self-hosted pair, so nothing but these two exact lines, once each, may be in it:
#   CONVEX_SELF_HOSTED_URL=<expected-loopback-url>
#   CONVEX_SELF_HOSTED_ADMIN_KEY=<instance>|<hex>
# Refusals name the line number, never its content (the key is a credential).
guard_check_self_hosted_envfile() {
	local file="$1" expected="$2" line n=0 url=0 key=0
	[[ "$expected" =~ ^http://127\.0\.0\.1:[0-9]+$ ]] || guard_die "a self-hosted target must be loopback, got '$expected'"
	[[ -f "$file" && ! -L "$file" ]] || guard_die "$file is missing or a symlink"
	while IFS= read -r line || [[ -n "$line" ]]; do
		n=$((n + 1))
		if [[ "$line" == "CONVEX_SELF_HOSTED_URL=$expected" ]]; then
			url=$((url + 1))
		elif [[ "${line%%=*}" == CONVEX_SELF_HOSTED_ADMIN_KEY && "${line#*=}" =~ ^[A-Za-z0-9_-]+\|[0-9a-f]+$ ]]; then
			key=$((key + 1))
		else
			guard_die "$file line $n is not one of the two settings a local admin file may hold"
		fi
	done <"$file"
	[[ $url -eq 1 && $key -eq 1 ]] ||
		guard_die "$file must set CONVEX_SELF_HOSTED_URL=$expected and an admin key exactly once each"
	return 0
}

# guard_clean_env: drop every variable that can silently retarget the Convex CLI.
guard_clean_env() {
	unset CONVEX_DEPLOY_KEY CONVEX_DEPLOYMENT_TOKEN CONVEX_OVERRIDE_ACCESS_TOKEN CONVEX_SELF_HOSTED_URL CONVEX_SELF_HOSTED_ADMIN_KEY CONVEX_URL CONVEX_DEPLOYMENT
	export PATH="$NODE22_BIN:$PATH"
	[[ -d "$BACKEND_DIR/convex" ]] || guard_die "BACKEND_DIR '$BACKEND_DIR' is not a Convex backend checkout"
	local branch
	branch="$(git -C "$BACKEND_DIR" branch --show-current 2>/dev/null)"
	[[ "$branch" != "master" && "$branch" != "main" ]] || guard_die "BACKEND_DIR is on $branch; push only from a feature worktree"
	guard_check_env_files
}

# guard_convex <deployment> <convex args...>: run one Convex CLI call against exactly that deployment.
guard_convex() {
	local deployment="$1"
	shift
	guard_check_args "$@"
	guard_check_name "${deployment#*:}"
	guard_check_env_files
	(cd "$BACKEND_DIR" && CONVEX_DEPLOYMENT="$deployment" bunx convex "$@")
}

# guard_verify_url <deployment> <expected-cloud-url>: the CLI must resolve to the URL we expect.
guard_verify_url() {
	local deployment="$1" expected="$2" got
	got="$(guard_convex "$deployment" function-spec 2>/dev/null | python3 -c 'import sys,json; print(json.load(sys.stdin).get("url",""))' 2>/dev/null)"
	[[ "$got" == "$expected" ]] || guard_die "CLI resolved to '${got:-<nothing>}', expected '$expected'"
}
