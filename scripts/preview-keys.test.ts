// scripts/preview-keys.sh puts a model key on the web preview backend. The key arrives on stdin and
// leaves only through the guarded preview script: this repo never reads a key from any deployment,
// never prints one, and never puts one in a process's arguments (where `ps` shows it).
import { spawnSync } from "node:child_process"
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, expect, test } from "vitest"

const script = join(import.meta.dirname, "preview-keys.sh")
const KEY = "sk-fake-0123456789abcdef"

let root: string
let backend: string
let log: string
let bin: string
beforeEach(() => {
	root = mkdtempSync(join(tmpdir(), "buna-preview-keys-"))
	backend = join(root, "backend")
	bin = join(root, "bin")
	log = join(root, "convex-calls.log")
	mkdirSync(join(backend, "convex"), { recursive: true })
	mkdirSync(bin)
	spawnSync("git", ["init", "-q", "-b", "feat/preview-keys-test", backend])
	// A made-up preview deployment, in the cloud dev shape backend-preview.sh insists on.
	const name = ["quiet", "heron", "42"].join("-")
	writeFileSync(
		join(backend, ".env.preview"),
		`CONVEX_DEPLOYMENT=dev:${name}\nCONVEX_URL=https://${name}.convex.cloud\nCONVEX_SITE_URL=https://${name}.convex.site\n`,
	)
	// The Convex CLI, faked: function-spec answers with the deployment's URL; every other call is
	// recorded with its arguments and whatever arrived on stdin.
	writeFileSync(
		join(bin, "bunx"),
		`#!/bin/bash
shift
if [[ "$1" == function-spec ]]; then echo "{\\"url\\":\\"https://\${CONVEX_DEPLOYMENT#dev:}.convex.cloud\\"}"; exit 0; fi
{ printf '%s|%s|' "$CONVEX_DEPLOYMENT" "$*"; [[ "$1 $2" == "env set" ]] && cat; echo; } >>"$FAKE_CONVEX_LOG"
`,
	)
	chmodSync(join(bin, "bunx"), 0o755)
	// The denylist's answer, faked: naming the protected deployments takes the maintainers' key.
	writeFileSync(
		join(bin, "bun"),
		`#!/bin/bash
if [[ "$1" == */denylist.ts ]]; then echo allowed; exit 0; fi
PATH="\${PATH#*:}" exec bun "$@"
`,
	)
	chmodSync(join(bin, "bun"), 0o755)
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

const run = (args: string[], stdin: string) =>
	spawnSync("bash", [script, ...args], {
		input: stdin,
		encoding: "utf8",
		env: { ...process.env, BACKEND_DIR: backend, NODE22_BIN: bin, FAKE_CONVEX_LOG: log },
	})
const calls = () => {
	try {
		return readFileSync(log, "utf8").trim().split("\n").filter(Boolean)
	} catch {
		return []
	}
}

test("a key piped in lands on the preview as that name, through stdin, and is never shown", () => {
	// `convex env get` and most clipboards end the value with a newline; the key is what precedes it.
	const result = run(["OPENAI_API_KEY"], `${KEY}\n`)
	expect(result.status).toBe(0)
	expect(calls()).toEqual([`dev:quiet-heron-42|env set OPENAI_API_KEY|${KEY}`])
	expect(`${result.stdout}${result.stderr}`).not.toContain(KEY)
	expect(result.stdout).toContain("OPENAI_API_KEY")
})

test("only the model key names are accepted", () => {
	for (const name of ["BETTER_AUTH_SECRET", "CONVEX_DEPLOY_KEY", "--web-search"]) {
		expect(run([name], KEY).status, name).toBe(64)
	}
	expect(run([], KEY).status).toBe(64)
	expect(run(["OPENAI_API_KEY", "TAVILY_API_KEY"], KEY).status).toBe(64)
	expect(calls()).toEqual([])
})

test("an empty value or more than one key is refused before anything is written", () => {
	expect(run(["OPENROUTER_API_KEY"], "").status).toBe(64)
	expect(run(["OPENROUTER_API_KEY"], "\n").status).toBe(64)
	const two = run(["OPENROUTER_API_KEY"], `${KEY}\nsk-test-second\n`)
	expect(two.status).toBe(64)
	expect(`${two.stdout}${two.stderr}`).not.toContain(KEY)
	expect(calls()).toEqual([])
})
