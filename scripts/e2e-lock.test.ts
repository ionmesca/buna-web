// The local e2e backends sit on fixed ports shared by every worktree on this machine, so every e2e
// entry point must run under the one lock in scripts/e2e-backend.sh, and nothing may slip past it.
import { spawn, spawnSync } from "node:child_process"
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, test } from "vitest"

const repo = join(import.meta.dirname, "..")
const script = join(repo, "scripts", "e2e-backend.sh")

describe("package scripts", () => {
	test("every script that starts Playwright goes through the e2e lock", () => {
		const { scripts } = JSON.parse(readFileSync(join(repo, "package.json"), "utf8")) as {
			scripts: Record<string, string>
		}
		const e2e = Object.entries(scripts).filter(([, command]) => /\bplaywright\b/.test(command))
		expect(e2e.map(([name]) => name).sort()).toEqual(["shots", "test:e2e", "test:e2e:pristine"])
		for (const [name, command] of e2e) {
			expect(command, name).toMatch(
				/^(E2E_[A-Z_]+=\w+ )*scripts\/e2e-backend\.sh with-lock playwright /,
			)
		}
	})
})

describe("the e2e lock", () => {
	let home: string
	let backend: string
	let log: string
	beforeEach(() => {
		home = mkdtempSync(join(tmpdir(), "buna-lock-home-"))
		backend = mkdtempSync(join(tmpdir(), "buna-lock-backend-"))
		mkdirSync(join(backend, "convex"))
		// The guard refuses a backend on main/master; a feature branch, as in a real worktree.
		spawnSync("git", ["init", "-q", "-b", "feat/lock-test", backend])
		log = join(home, "order.log")
	})
	afterEach(() => {
		rmSync(home, { recursive: true, force: true })
		rmSync(backend, { recursive: true, force: true })
	})

	/** `e2e-backend.sh with-lock bash -c <shell>`; resolves with the exit code. */
	const withLock = (shell: string, env: Record<string, string> = {}) =>
		new Promise<number | null>((resolve) => {
			const child = spawn("bash", [script, "with-lock", "bash", "-c", shell], {
				env: { ...process.env, HOME: home, BACKEND_DIR: backend, LOG: log, SCRIPT: script, ...env },
				stdio: "ignore",
			})
			child.on("exit", resolve)
		})
	const order = () => readFileSync(log, "utf8").trim().split("\n")
	const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

	test("a second run waits for the first, even with a token it did not get from the holder", async () => {
		const first = withLock('echo first-start >>"$LOG"; sleep 1.5; echo first-end >>"$LOG"')
		await pause(500)
		const second = withLock('echo second >>"$LOG"', { BUNA_E2E_LOCK_TOKEN: "forged" })
		expect(await Promise.all([first, second])).toEqual([0, 0])
		expect(order()).toEqual(["first-start", "first-end", "second"])
	}, 20_000)

	test("a command inside a locked run passes straight through instead of waiting on itself", async () => {
		const run = withLock(
			'echo outer >>"$LOG"; bash "$SCRIPT" with-lock bash -c \'echo inner >>"$LOG"\'; echo done >>"$LOG"',
		)
		expect(await Promise.race([run, pause(8_000).then(() => "deadlocked")])).toBe(0)
		expect(order()).toEqual(["outer", "inner", "done"])
	}, 20_000)
})
