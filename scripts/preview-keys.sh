#!/usr/bin/env bash
# Copies the shared model keys to the web preview backend without printing them. Run by the owner
# (morning step 2), or by a session that is allowed to handle these secrets. Never by a test.
#
#   scripts/preview-keys.sh                OPENROUTER_API_KEY and OPENAI_API_KEY
#   scripts/preview-keys.sh --web-search   the same, plus TAVILY_API_KEY
#
# Reads: one `convex env get NAME` per key from the dev deployment named in the main backend
# checkout's .env.local ($PREVIEW_KEYS_SOURCE_DIR, default ~/Developer/buna-agent). That is the one
# read this repo makes of a deployment the guard otherwise refuses: named keys only, never
# `env list`, never a prod: deployment, never with a deploy key in reach.
# Writes: through scripts/backend-preview.sh env-set-secret (the guard), value on stdin.
# Nothing is echoed; a key that is not set at the source is reported by name and skipped.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/convex-guard.sh
source "$here/lib/convex-guard.sh"

names=(OPENROUTER_API_KEY OPENAI_API_KEY)
case "${1:-}" in
"") ;;
--web-search) names+=(TAVILY_API_KEY) ;;
*) guard_die "unknown option '$1' (see the header of this script)" ;;
esac

SOURCE_DIR="${PREVIEW_KEYS_SOURCE_DIR:-$HOME/Developer/buna-agent}"
[[ -d "$SOURCE_DIR/convex" ]] || guard_die "$SOURCE_DIR is not a Convex backend checkout"

# The source must be a cloud dev deployment, and nothing the CLI reads there may retarget it.
for f in "$SOURCE_DIR/.env.local" "$SOURCE_DIR/.env"; do
	[[ -f "$f" ]] || continue
	found="$(bun "$GUARD_LIB/dotenv-peek.ts" set "$f" CONVEX_DEPLOY_KEY CONVEX_DEPLOYMENT_TOKEN \
		CONVEX_SELF_HOSTED_URL CONVEX_SELF_HOSTED_ADMIN_KEY CONVEX_OVERRIDE_ACCESS_TOKEN)" ||
		guard_die "could not read $f"
	[[ -z "$found" ]] || guard_die "$f sets $(echo $found); refusing to read keys next to a deploy key"
done
SOURCE="$(guard_dotenv_get "$SOURCE_DIR/.env.local" CONVEX_DEPLOYMENT)"
[[ "$SOURCE" =~ ^dev:[a-z]+-[a-z]+-[0-9]+$ ]] || guard_die "the source must be a dev: deployment, got '${SOURCE:-<none>}'"

# The target is checked by backend-preview.sh; this only refuses a copy onto itself.
TARGET="$(bun "$GUARD_LIB/dotenv-peek.ts" get "$BACKEND_DIR/.env.preview" CONVEX_DEPLOYMENT)"
[[ -n "$TARGET" && "$TARGET" != "$SOURCE" ]] || guard_die "the preview target is missing or is the source"

source_get() { # NAME → value on stdout, nothing else
	(
		cd "$SOURCE_DIR"
		env -u CONVEX_DEPLOY_KEY -u CONVEX_DEPLOYMENT_TOKEN -u CONVEX_OVERRIDE_ACCESS_TOKEN \
			-u CONVEX_SELF_HOSTED_URL -u CONVEX_SELF_HOSTED_ADMIN_KEY -u CONVEX_URL \
			CONVEX_DEPLOYMENT="$SOURCE" PATH="$NODE22_BIN:$PATH" bunx convex env get "$1" 2>/dev/null
	)
}

copied=0
for name in "${names[@]}"; do
	set +e
	present="$(source_get "$name" | wc -c | tr -d ' ')"
	set -e
	if [[ "${present:-0}" -le 1 ]]; then
		echo "preview-keys: $name is not set on the source; skipped"
		continue
	fi
	source_get "$name" | "$here/backend-preview.sh" env-set-secret "$name"
	copied=$((copied + 1))
done
echo "preview-keys: $copied key(s) copied to the preview (values not shown)"
