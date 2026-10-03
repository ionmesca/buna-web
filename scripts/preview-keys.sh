#!/usr/bin/env bash
# Puts one model key on the web preview backend without printing it. The value comes in on stdin;
# this repo never reads a key from any deployment. Run by the owner or a self-hoster, never by a test.
#
#   pbpaste | scripts/preview-keys.sh OPENROUTER_API_KEY        from the clipboard (macOS)
#   op read 'op://<vault>/<item>/credential' | scripts/preview-keys.sh OPENAI_API_KEY
#                                                                from a password manager's CLI
#   (cd <a backend checkout> && bunx convex env get OPENAI_API_KEY) | scripts/preview-keys.sh OPENAI_API_KEY
#                                                                from a deployment you run (your command,
#                                                                in your checkout; nothing is shown)
#   scripts/preview-keys.sh TAVILY_API_KEY                       in a terminal: paste it, input hidden
#
# Names: OPENROUTER_API_KEY (chat and import), OPENAI_API_KEY (voice), TAVILY_API_KEY (only if the
# first plan may search the web). The write goes through `scripts/backend-preview.sh env-set-secret`,
# which picks the preview deployment and refuses the shared dev and production ones; the value reaches
# the Convex CLI on stdin, never as an argument. One key per call: one line, no spaces.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/convex-guard.sh
source "$here/lib/convex-guard.sh"

[[ $# -eq 1 ]] || guard_die "one name, value on stdin: pbpaste | scripts/preview-keys.sh OPENAI_API_KEY"
case "$1" in
OPENROUTER_API_KEY | OPENAI_API_KEY | TAVILY_API_KEY) name="$1" ;;
*) guard_die "'$1' is not a model key this script sets (OPENROUTER_API_KEY, OPENAI_API_KEY, TAVILY_API_KEY)" ;;
esac

if [[ -t 0 ]]; then
	IFS= read -rs -p "Paste $name (hidden), then press Return: " value
	echo >&2
else
	value="$(cat)" # drops the trailing newline `convex env get` and clipboards add
fi
value="${value%$'\r'}"
[[ -n "$value" ]] || guard_die "no value for $name on stdin"
if [[ "$value" == *[[:space:]]* ]]; then
	unset value
	guard_die "the value for $name has a space or a line break; pipe exactly one key"
fi

printf %s "$value" | "$here/backend-preview.sh" env-set-secret "$name"
unset value
