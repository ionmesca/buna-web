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

	test("callers cannot pick the target with CLI flags", () => {
		expect(guard("guard_check_args run fn --env-file other.env")).toBe(64)
		expect(guard("guard_check_args run --deployment=quiet-heron-42 '{}'")).toBe(64)
		expect(guard("guard_check_args run fn '{}' --prod")).toBe(64)
		expect(guard("guard_check_args dev --once --typecheck disable")).toBe(0)
		expect(guard(`guard_check_args run fn '{"note":"see --url docs"}'`)).toBe(0)
	})
})
