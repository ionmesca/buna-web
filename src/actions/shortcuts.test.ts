// Keyboard shortcuts come from the actions' own `shortcut` fields; one listener serves them all.
// Single letters fire only outside text fields, only on desktop, and only while shortcuts are on;
// modified keys (⌘K) work everywhere.
import { expect, test } from "vitest"
import { z } from "zod"
import { type ActionDef, defineAction, type Shortcut } from "./define"
import { createRegistry } from "./registry"
import { installShortcuts, type KeyLike, shortcutTable } from "./shortcuts"

const input = z.object({}).strict()
const def = (name: string, shortcut: Shortcut): ActionDef =>
	defineAction({
		name,
		title: "Sample",
		description: "Use when testing.",
		phase: "ui",
		input,
		effect: "navigate",
		risk: "read",
		confirm: "none",
		idempotent: "natural",
		shortcut,
		load: async () => ({ default: { run: async () => ({ ok: true, summary: "" }) } }),
	})

const registry = createRegistry([
	def("open_plan", { key: "p", scope: "global" }),
	def("open_palette", { key: "mod+k", scope: "global" }),
	def("fold_sidebar", { key: "[", scope: "global" }),
	def("check_row", { key: "x", scope: "row" }),
	def("next_step", { key: "ArrowRight", scope: "cook" }),
])

function harness(state: { enabled?: boolean; desktop?: boolean; scopes?: string[] } = {}) {
	let listener: ((event: KeyLike) => void) | undefined
	const ran: string[] = []
	const prevented: string[] = []
	const stop = installShortcuts(
		{
			addEventListener: (_type, fn) => {
				listener = fn as (event: KeyLike) => void
			},
			removeEventListener: () => {
				listener = undefined
			},
		},
		{
			table: shortcutTable(registry),
			enabled: () => state.enabled ?? true,
			desktop: () => state.desktop ?? true,
			activeScopes: () => new Set(state.scopes ?? ["global"]),
			run: (name) => ran.push(name),
		},
	)
	const press = (key: string, extra: Partial<KeyLike> = {}) =>
		listener?.({
			key,
			metaKey: false,
			ctrlKey: false,
			altKey: false,
			isComposing: false,
			defaultPrevented: false,
			target: { tagName: "BODY", isContentEditable: false },
			preventDefault: () => prevented.push(key),
			...extra,
		})
	return { press, ran, prevented, stop, listening: () => listener !== undefined }
}

test("the table lists every action that declares a shortcut", () => {
	expect(shortcutTable(registry).map((b) => `${b.scope}:${b.key}:${b.name}`)).toEqual([
		"global:p:open_plan",
		"global:mod+k:open_palette",
		"global:[:fold_sidebar",
		"row:x:check_row",
		"cook:ArrowRight:next_step",
	])
})

test("a single letter runs its action outside fields and claims the key", () => {
	const keys = harness()
	keys.press("p")
	keys.press("P", { altKey: true })
	expect(keys.ran).toEqual(["open_plan"])
	expect(keys.prevented).toEqual(["p"])
})

test("a sign that the keyboard types with Alt held is that sign: [ on a German Mac or PC", () => {
	const keys = harness()
	keys.press("[", { altKey: true })
	keys.press("[", { altKey: true, ctrlKey: true })
	keys.press("[", { altKey: true, metaKey: true })
	keys.press("k", { altKey: true, ctrlKey: true })
	expect(keys.ran).toEqual(["fold_sidebar", "fold_sidebar"])
})

test("single letters never fire in text fields, on phones, or when shortcuts are off; ⌘K still does", () => {
	const inField = harness()
	inField.press("p", { target: { tagName: "INPUT", isContentEditable: false } })
	inField.press("p", { target: { tagName: "DIV", isContentEditable: true } })
	inField.press("k", { metaKey: true, target: { tagName: "TEXTAREA", isContentEditable: false } })
	expect(inField.ran).toEqual(["open_palette"])

	const phone = harness({ desktop: false })
	phone.press("p")
	phone.press("k", { ctrlKey: true })
	expect(phone.ran).toEqual(["open_palette"])

	const off = harness({ enabled: false })
	off.press("p")
	expect(off.ran).toEqual([])
})

test("row and cook keys fire only while their scope is active; composition and handled keys are ignored", () => {
	const keys = harness({ scopes: ["global", "row"] })
	keys.press("x")
	keys.press("ArrowRight")
	keys.press("p", { isComposing: true })
	keys.press("p", { defaultPrevented: true })
	expect(keys.ran).toEqual(["check_row"])
})

test("stopping removes the one listener", () => {
	const keys = harness()
	expect(keys.listening()).toBe(true)
	keys.stop()
	expect(keys.listening()).toBe(false)
})

test("two actions on one key: the one that only applies on some screens wins there and steps aside elsewhere", () => {
	const shared = createRegistry([
		def("open_plus", { key: "c", scope: "global" }),
		{ ...def("start_cook", { key: "c", scope: "global" }), available: () => true },
	])
	const run = (onRead: boolean) => {
		let listener: ((event: KeyLike) => void) | undefined
		const ran: string[] = []
		installShortcuts(
			{
				addEventListener: (_type, fn) => {
					listener = fn as (event: KeyLike) => void
				},
				removeEventListener: () => {},
			},
			{
				table: shortcutTable(shared),
				enabled: () => true,
				desktop: () => true,
				activeScopes: () => new Set(["global"]),
				available: (name) => name !== "start_cook" || onRead,
				run: (name) => ran.push(name),
			},
		)
		listener?.({
			key: "c",
			metaKey: false,
			ctrlKey: false,
			altKey: false,
			isComposing: false,
			defaultPrevented: false,
			target: { tagName: "BODY", isContentEditable: false },
			preventDefault: () => {},
		})
		return ran
	}
	expect(run(true)).toEqual(["start_cook"])
	expect(run(false)).toEqual(["open_plus"])
})
