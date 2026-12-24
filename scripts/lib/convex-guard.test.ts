// The guard must read the backend's env files exactly as the Convex CLI does (dotenv), because the CLI
// prefers a deploy key found there over the deployment the guard chose.
import { spawnSync } from "node:child_process"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, test } from "vitest"
import { parseDotenv } from "./dotenv-peek.ts"

let backend: string
beforeEach(() => {
	backend = mkdtempSync(join(tmpdir(), "buna-guard-"))
})
afterEach(() => rmSync(backend, { recursive: true, force: true }))

/** Runs one guard function in bash against the temp backend; returns the exit code (64 = refused). */
const guard = (call: string, files: Record<string, string> = {}) => {
	for (const [name, text] of Object.entries(files)) writeFileSync(join(backend, name), text)
	const lib = join(import.meta.dirname, "convex-guard.sh")
	return spawnSync("bash", ["-c", `source "${lib}"; ${call}`], {
		env: { ...process.env, BACKEND_DIR: backend },
		stdio: "ignore",
	}).status
}

describe("dotenv parsing", () => {
	test("reads every form dotenv accepts, and the last assignment wins", () => {
		expect(
			parseDotenv(
				'A=1\nB: two\nexport C = \'three\' # note\nD="x\\ny"\nE=""\n# F=hidden\nA=last\n',
			),
		).toEqual({ A: "last", B: "two", C: "three", D: "x\ny", E: "" })
	})
})

/** The guard with the denylist's answer faked: `bun` answers denylist.ts itself, as `verdict`. */
const guardWithVerdict = (verdict: string, call: string, files: Record<string, string> = {}) => {
	for (const [name, text] of Object.entries(files)) writeFileSync(join(backend, name), text)
	const lib = join(import.meta.dirname, "convex-guard.sh")
	const bun = `bun() { if [[ "$1" == */denylist.ts ]]; then echo "${verdict}"; else command bun "$@"; fi; }`
	const run = spawnSync("bash", ["-c", `${bun}; source "${lib}"; ${call}`], {
		env: { ...process.env, BACKEND_DIR: backend },
		encoding: "utf8",
	})
	return { status: run.status, stderr: run.stderr }
}

describe("convex-guard env files", () => {
	test("a backend with no overrides passes", () => {
		expect(guard("guard_check_env_files")).toBe(0)
		expect(
			guard("guard_check_env_files", {
				".env.local": "CONVEX_DEPLOYMENT=anonymous:anonymous-web\n",
			}),
		).toBe(0)
	})

	test("a deploy key or token in either file is refused, whatever the syntax", () => {
		expect(guard("guard_check_env_files", { ".env.local": "CONVEX_DEPLOY_KEY: abc123\n" })).toBe(64)
		expect(
			guard("guard_check_env_files", { ".env": 'export CONVEX_DEPLOYMENT_TOKEN="abc123"\n' }),
		).toBe(64)
		expect(guard("guard_check_env_files", { ".env": "CONVEX_SELF_HOSTED_URL = http://x\n" })).toBe(
			64,
		)
	})

	test("empty or commented-out keys are harmless and pass", () => {
		expect(
			guard("guard_check_env_files", {
				".env.local": 'CONVEX_DEPLOY_KEY=""\n# CONVEX_DEPLOYMENT_TOKEN=abc123\n',
			}),
		).toBe(0)
	})

	test("a prod deployment is refused; a local start needs an anonymous one", () => {
		expect(
			guard("guard_check_env_files", { ".env": "CONVEX_DEPLOYMENT: prod:quiet-heron-42\n" }),
		).toBe(64)
		expect(
			guard("guard_check_local_only", { ".env": "CONVEX_DEPLOYMENT=dev:quiet-heron-42\n" }),
		).toBe(64)
		expect(
			guard("guard_check_local_only", { ".env": "CONVEX_DEPLOYMENT=anonymous:anonymous-web\n" }),
		).toBe(0)
	})

	test("a local start refuses a cloud deployment the denylist allows", () => {
		const run = guardWithVerdict("allowed", "guard_check_local_only", {
			".env": "CONVEX_DEPLOYMENT=dev:quiet-heron-42\n",
		})
		expect(run.status).toBe(64)
		expect(run.stderr).toContain("starts only from an anonymous deployment")
	})

	test("the denylist's verdict decides: allowed passes, refused never does", () => {
		expect(guardWithVerdict("allowed", "guard_check_name quiet-heron-42").status).toBe(0)
		const refused = guardWithVerdict("refused", "guard_check_name anonymous-web")
		expect(refused.status).toBe(64)
		expect(refused.stderr).toContain("the shared dev or the production deployment")
	})

	test("without the denylist key only a local anonymous deployment passes; a wrong key fails", () => {
		// Empty counts as unset, and wins over a maintainer's own .env.local.
		const check = (name: string, key = "") =>
			guard(`export BUNA_DENYLIST_KEY="${key}"; guard_check_name "${name}"`)
		expect(check("anonymous-web")).toBe(0)
		expect(check("quiet-heron-42")).toBe(64)
		expect(check("anonymous-web", "not the key")).toBe(64)
	})

	test("a self-hosted admin file holds exactly a loopback URL and an admin key, once each", () => {
		const check = (text: string, expected = "http://127.0.0.1:3310") =>
			guard(`guard_check_self_hosted_envfile "${backend}/admin.env" "${expected}"`, {
				"admin.env": text,
			})
		const url = "CONVEX_SELF_HOSTED_URL=http://127.0.0.1:3310"
		const key = "CONVEX_SELF_HOSTED_ADMIN_KEY=fake-instance|01ab"
		expect(check(`${url}\n${key}\n`)).toBe(0)
		// dotenv lets the last assignment win, so a second URL line retargets the CLI.
		expect(check(`${url}\n${key}\nCONVEX_SELF_HOSTED_URL=https://example.convex.cloud\n`)).toBe(64)
		expect(check(`${url}\n${url}\n${key}\n`)).toBe(64)
		// A deploy key in the file wins over the self-hosted pair.
		expect(check(`${url}\n${key}\nCONVEX_DEPLOY_KEY=dev:quiet-heron-42|abc\n`)).toBe(64)
		expect(check(`${url}\n${key}\nCONVEX_DEPLOYMENT=dev:quiet-heron-42\n`)).toBe(64)
		expect(check(`${url}\nexport ${key}\n`)).toBe(64)
		expect(check(`${url}\nCONVEX_SELF_HOSTED_ADMIN_KEY=dev:quiet-heron-42|abc\n`)).toBe(64)
		expect(check(`${url}\n`)).toBe(64)
		expect(check(`${key}\n`)).toBe(64)
		expect(check(`${url}\n${key}\n`, "https://example.convex.cloud")).toBe(64)
	})

	test("a refused admin file is reported without its key", () => {
		writeFileSync(
			join(backend, "admin.env"),
			"CONVEX_SELF_HOSTED_URL=http://127.0.0.1:3310\nCONVEX_SELF_HOSTED_ADMIN_KEY=fake-instance|0badc0de\nCONVEX_DEPLOY_KEY=x\n",
		)
		const lib = join(import.meta.dirname, "convex-guard.sh")
		const run = spawnSync(
			"bash",
			[
				"-c",
				`source "${lib}"; guard_check_self_hosted_envfile "${backend}/admin.env" http://127.0.0.1:3310`,
			],
			{ env: { ...process.env, BACKEND_DIR: backend }, encoding: "utf8" },
		)
		expect(run.status).toBe(64)
		expect(run.stderr).toContain("REFUSED")
		expect(`${run.stdout}${run.stderr}`).not.toContain("0badc0de")
	})

	test("callers cannot pick the target with CLI flags", () => {
		expect(guard("guard_check_args run fn --env-file other.env")).toBe(64)
		expect(guard("guard_check_args run --deployment=quiet-heron-42 '{}'")).toBe(64)
		expect(guard("guard_check_args run fn '{}' --prod")).toBe(64)
		expect(guard("guard_check_args dev --once --typecheck disable")).toBe(0)
		expect(guard(`guard_check_args run fn '{"note":"see --url docs"}'`)).toBe(0)
	})
})
