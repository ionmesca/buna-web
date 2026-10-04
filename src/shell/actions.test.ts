// The shell's actions through the runner, as a key, the palette or an agent would run them: rooms
// navigate, overlays open one at a time and toggle, and keyboard-opened surfaces appear at once.
import { afterEach, expect, test, vi } from "vitest"
import { z } from "zod"
import { createRegistry, createRunner, defineAction } from "@/actions"
import { createFakeBackend } from "@/backend/fake"
import { createScreenContext } from "@/context"
import { seedAskDraft } from "@/domains/chat"
import { shellActions } from "./actions"
import { createPlusPress, LONG_PRESS_MS } from "./plus-press"
import { shellPreferences } from "./preferences"
import { shellUi, voiceHostProps } from "./ui-store"

// Where the words land (Chat's draft, kept for this person in this household) is Chat's to test
// (src/domains/chat/interface.test.ts); here, only that open_ask hands them over.
vi.mock("@/domains/chat", async (importOriginal) => ({
	...(await importOriginal<typeof import("@/domains/chat")>()),
	seedAskDraft: vi.fn(async () => {}),
}))

// Stands in for S9's action of the same name and input, so the + circle's long press is checked
// against a registered action rather than a string.
const calls: string[] = []
const talkToBuna = defineAction({
	name: "talk_to_buna",
	title: "Talk to Buna",
	description: "Test stand-in for Voice's action.",
	phase: "ui",
	input: z.object({}).strict(),
	effect: "write",
	risk: "benign-write",
	confirm: "none",
	idempotent: "natural",
	agent: false,
	load: async () => ({
		default: {
			async run() {
				calls.push("talk_to_buna")
				return { ok: true as const, summary: "Talking" }
			},
		},
	}),
})

function harness() {
	const visited: string[] = []
	const runner = createRunner({
		registry: createRegistry([...shellActions, talkToBuna]),
		client: createFakeBackend().client,
		screen: createScreenContext(),
		navigate: (to) => visited.push(to),
	})
	return { runner, visited }
}

afterEach(() => {
	shellUi.reset()
	vi.useRealTimers()
	vi.unstubAllGlobals()
	calls.length = 0
})

test("go_* actions move to their room and close any open overlay", async () => {
	const { runner, visited } = harness()
	shellUi.open("plus")
	expect(await runner.run("go_shopping", {}, { source: "keyboard" })).toMatchObject({ ok: true })
	await runner.run("go_library", {}, { source: "palette" })
	await runner.run("go_plan", {}, { source: "pointer" })
	await runner.run("go_settings", {}, { source: "pointer" })
	expect(visited).toEqual(["/shopping", "/library", "/plan", "/settings"])
	expect(shellUi.get().plus).toBe(false)
})

test("overlays open one at a time and a second press closes", async () => {
	const { runner } = harness()
	await runner.run("open_palette", {}, { source: "keyboard" })
	expect(shellUi.get()).toMatchObject({ palette: true, plus: false, instant: true })
	await runner.run("open_plus", {}, { source: "pointer" })
	expect(shellUi.get()).toMatchObject({ palette: false, plus: true, instant: false })
	await runner.run("open_plus", {}, { source: "keyboard" })
	expect(shellUi.get().plus).toBe(false)
	await runner.run("show_shortcuts", {}, { source: "palette" })
	expect(shellUi.get()).toMatchObject({ shortcuts: true, instant: true })
})

test("a stray field is refused, never silently dropped", async () => {
	const { runner } = harness()
	expect(await runner.run("go_plan", { room: "x" }, { source: "webmcp" })).toMatchObject({
		ok: false,
		code: "invalid_input",
		outcome: "not_sent",
	})
})

test("open_ask with a draft opens Ask with the words typed in, and sends nothing", async () => {
	vi.stubGlobal("window", { location: { href: "https://buna.test/plan" } })
	const { runner, visited } = harness()
	const draft = "Plan the next few days"
	expect(await runner.run("open_ask", { draft }, { source: "pointer" })).toMatchObject({ ok: true })
	expect(visited).toEqual(["/plan?ask=1"])
	// Into Chat's one draft (docs/decisions/2026-10-04-s8-draft-out-of-interface.md).
	expect(seedAskDraft).toHaveBeenCalledWith(draft)
	expect(await runner.run("open_ask", { open: false, draft }, { source: "webmcp" })).toMatchObject({
		ok: false,
		code: "invalid_input",
		outcome: "not_sent",
	})
})

test("the theme and single-letter shortcuts are per-device preferences", async () => {
	const { runner } = harness()
	await runner.run("set_single_letter_shortcuts", { enabled: false }, { source: "pointer" })
	expect(shellPreferences.get().singleKeys).toBe(false)
	await runner.run("set_single_letter_shortcuts", { enabled: true }, { source: "pointer" })
	expect(shellPreferences.get().singleKeys).toBe(true)
	await runner.run("set_theme", { theme: "dark" }, { source: "pointer" })
	expect(shellPreferences.get().theme).toBe("dark")
	expect(await runner.run("set_theme", { theme: "sepia" }, { source: "pointer" })).toMatchObject({
		ok: false,
		code: "invalid_input",
	})
})

test("the + circle runs the real actions: tap, held press, and tap during a call", async () => {
	vi.useFakeTimers()
	vi.stubGlobal("window", { location: { href: "https://buna.test/plan" } })
	const { runner, visited } = harness()
	let live = false
	const press = createPlusPress({
		run: (next) => void runner.run(next.name, next.input, { source: next.source }),
		live: () => live,
	})
	press.down()
	press.release()
	press.click({ keyboard: false })
	await vi.runAllTimersAsync()
	expect(shellUi.get()).toMatchObject({ plus: true, instant: false })
	shellUi.reset()

	press.down()
	await vi.advanceTimersByTimeAsync(LONG_PRESS_MS)
	press.release()
	press.click({ keyboard: false })
	await vi.runAllTimersAsync()
	expect(calls).toEqual(["talk_to_buna"])
	expect(shellUi.get().plus).toBe(false)

	live = true
	press.click({ keyboard: false })
	await vi.runAllTimersAsync()
	expect(visited).toEqual(["/plan?ask=1"])
	expect(shellUi.get().plus).toBe(false)
})

test("Voice's host is told whether Chat is on screen and whether the + sheet is open", () => {
	expect(voiceHostProps(shellUi.get())).toEqual({ chatOnScreen: false, plusOpen: false })
	const leave = shellUi.markChat()
	shellUi.open("plus")
	expect(voiceHostProps(shellUi.get())).toEqual({ chatOnScreen: true, plusOpen: true })
	leave()
	expect(voiceHostProps(shellUi.get()).chatOnScreen).toBe(false)
})
