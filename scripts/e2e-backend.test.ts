// scripts/e2e-backend.sh owns the local e2e backends. They sit on fixed ports shared by every worktree
// on this machine, so every e2e entry point runs under its one lock and nothing slips past it; and a
// pristine CLI call never leaves the seeded lane's .env.local pointing at a backend it then deletes.
import { spawn, spawnSync } from "node:child_process"
import {
	chmodSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, test } from "vitest"

const repo = join(import.meta.dirname, "..")
const script = join(repo, "scripts", "e2e-backend.sh")

describe("package scripts", () => {
	const { scripts } = JSON.parse(readFileSync(join(repo, "package.json"), "utf8")) as {
		scripts: Record<string, string>
	}
	const e2e = Object.entries(scripts).filter(([, command]) => /\bplaywright\b/.test(command))

	test("every script that starts Playwright goes through the e2e lock", () => {
		expect(e2e.map(([name]) => name).sort()).toEqual([
			"shots",
			"test:e2e",
			"test:e2e:pristine",
			"test:visual",
		])
		for (const [name, command] of e2e) {
			expect(command, name).toMatch(
				/^(E2E_[A-Z_]+=\w+ )*scripts\/e2e-backend\.sh with-lock playwright /,
			)
		}
	})

	test("each script names its lane and mode, so nothing left in the shell can switch them", () => {
		const pinned = Object.fromEntries(
			e2e.map(([name, command]) => [
				name,
				`${command.match(/\bE2E_LANE=(\w+)/)?.[1]} ${command.match(/\bE2E_SHOTS=(\w+)/)?.[1]}`,
			]),
		)
		expect(pinned).toEqual({
			"test:e2e": "seeded 0",
			"test:e2e:pristine": "pristine 0",
			shots: "seeded 1",
			// The design-system visual suite runs on a static Storybook, no backend; it takes the lock so
			// heavy browser runs across worktrees go one at a time.
			"test:visual": "none 0",
		})
	})
})

let home: string
let backend: string
beforeEach(() => {
	home = mkdtempSync(join(tmpdir(), "buna-e2e-home-"))
	backend = mkdtempSync(join(tmpdir(), "buna-e2e-backend-"))
	mkdirSync(join(backend, "convex"))
	// The guard refuses a backend on main/master; a feature branch, as in a real worktree.
	spawnSync("git", ["init", "-q", "-b", "feat/e2e-backend-test", backend])
})
afterEach(() => {
	rmSync(home, { recursive: true, force: true })
	rmSync(backend, { recursive: true, force: true })
})

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

describe("the e2e lock", () => {
	const log = () => join(home, "order.log")

	/** `e2e-backend.sh with-lock bash -c <shell>`; resolves with the exit code. */
	const withLock = (shell: string, env: Record<string, string> = {}) =>
		new Promise<number | null>((resolve) => {
			const child = spawn("bash", [script, "with-lock", "bash", "-c", shell], {
				env: {
					...process.env,
					HOME: home,
					BACKEND_DIR: backend,
					LOG: log(),
					SCRIPT: script,
					...env,
				},
				stdio: "ignore",
			})
			child.on("exit", resolve)
		})
	const order = () => readFileSync(log(), "utf8").trim().split("\n")

	test("a second run waits for the first, even with a token it did not get from the holder", async () => {
		const first = withLock('echo first-start >>"$LOG"; sleep 1.5; echo first-end >>"$LOG"')
		// Start the second only once the first holds the lock: a fixed pause raced a slow start
		// on a busy machine, and the second took the lock before the first had it.
		for (let waited = 0; !(existsSync(log()) && order().includes("first-start")); waited += 50) {
			if (waited > 10_000) throw new Error("the first run never started")
			await pause(50)
		}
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

describe("the seeded lane's .env.local around a pristine CLI call", () => {
	const SEEDED =
		"CONVEX_DEPLOYMENT=anonymous:anonymous-web\nNEXT_PUBLIC_CONVEX_URL=http://127.0.0.1:3210\n"
	const envLocal = () => join(backend, ".env.local")
	const pidFile = () => join(home, "script.pid")

	beforeEach(() => {
		// A pristine backend's admin file, as pristine-up writes it.
		const pristine = join(backend, ".convex", "web-e2e", "pristine")
		mkdirSync(pristine, { recursive: true })
		writeFileSync(
			join(pristine, "admin.env"),
			"CONVEX_SELF_HOSTED_URL=http://127.0.0.1:3310\nCONVEX_SELF_HOSTED_ADMIN_KEY=fake-instance|01ab\n",
		)
		// The Convex CLI, faked: it resolves to the pristine backend, and `run` rewrites .env.local to
		// name that backend, as `convex dev` does. With INTERRUPT set it then sends the script TERM
		// while the call is still in flight.
		const bin = join(home, "bin")
		mkdirSync(bin)
		writeFileSync(
			join(bin, "bunx"),
			`#!/bin/bash
shift
case "$1" in
function-spec) echo '{"url":"http://127.0.0.1:3310"}' ;;
run)
	printf 'NEXT_PUBLIC_CONVEX_URL=http://127.0.0.1:3310\\n' >.env.local
	[[ -n "\${INTERRUPT:-}" ]] && kill -TERM "$(cat "$SCRIPT_PIDFILE")"
	echo '{}'
	;;
esac
`,
		)
		chmodSync(join(bin, "bunx"), 0o755)
	})

	/** `pristine-run` inside a locked run (as the Playwright fixture calls it); returns its exit code. */
	const pristineRun = (interrupt: boolean) =>
		spawnSync(
			"bash",
			[
				script,
				"with-lock",
				"bash",
				"-c",
				'bash "$SCRIPT" pristine-run fn & echo $! >"$SCRIPT_PIDFILE"; wait $!',
			],
			{
				env: {
					...process.env,
					HOME: home,
					BACKEND_DIR: backend,
					NODE22_BIN: join(home, "bin"),
					SCRIPT: script,
					SCRIPT_PIDFILE: pidFile(),
					...(interrupt ? { INTERRUPT: "1" } : {}),
				},
				stdio: "ignore",
				timeout: 15_000,
			},
		).status
	const envLocalNow = () => (existsSync(envLocal()) ? readFileSync(envLocal(), "utf8") : "<absent>")

	for (const interrupt of [false, true]) {
		const when = interrupt ? "interrupted mid-call" : "after the call"
		test(`a seeded .env.local is put back ${when}`, () => {
			writeFileSync(envLocal(), SEEDED)
			expect(pristineRun(interrupt)).toBe(interrupt ? 143 : 0)
			expect(envLocalNow()).toBe(SEEDED)
		})
		test(`an empty .env.local stays empty ${when}`, () => {
			writeFileSync(envLocal(), "")
			expect(pristineRun(interrupt)).toBe(interrupt ? 143 : 0)
			expect(envLocalNow()).toBe("")
		})
		test(`no .env.local stays no .env.local ${when}`, () => {
			expect(pristineRun(interrupt)).toBe(interrupt ? 143 : 0)
			expect(envLocalNow()).toBe("<absent>")
		})
	}
})
