// The shell's actions through the runner, as a key, the palette or an agent would run them: rooms
// navigate, overlays open one at a time and toggle, and keyboard-opened surfaces appear at once.
import { afterEach, expect, test } from "vitest"
import { createRegistry, createRunner } from "@/actions"
import { createFakeBackend } from "@/backend/fake"
import { createScreenContext } from "@/context"
import { shellActions } from "./actions"
import { shellPreferences } from "./preferences"
import { shellUi } from "./ui-store"

function harness() {
	const visited: string[] = []
	const runner = createRunner({
		registry: createRegistry(shellActions),
		client: createFakeBackend().client,
		screen: createScreenContext(),
		navigate: (to) => visited.push(to),
	})
	return { runner, visited }
}

afterEach(() => shellUi.reset())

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
