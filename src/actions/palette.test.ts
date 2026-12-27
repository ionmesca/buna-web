// The command palette lists what can run here and now with no further input, grouped by phase and
// filtered by what the person types.
import { expect, test } from "vitest"
import { z } from "zod"
import { createScreenContext } from "@/context/screen-context"
import { type ActionDef, defineAction, type Phase } from "./define"
import { paletteItems } from "./palette"
import { createRegistry } from "./registry"

const none = z.object({}).strict()
const needsId = z.object({ itemId: z.string().describe("The item.") }).strict()

const def = (
	name: string,
	title: string,
	phase: Phase,
	extra: Partial<ActionDef<z.ZodObject<z.ZodRawShape, z.core.$strict>>> = {},
): ActionDef =>
	defineAction({
		name,
		title,
		description: "Use when testing.",
		phase,
		input: none,
		effect: "navigate",
		risk: "read",
		confirm: "none",
		idempotent: "natural",
		load: async () => ({ default: { run: async () => ({ ok: true, summary: "" }) } }),
		...extra,
	})

const registry = createRegistry([
	def("open_plan", "Go to Plan", "ui", { shortcut: { key: "p", scope: "global" } }),
	def("open_shopping", "Go to Shopping", "ui"),
	def("clear_checked", "Clear checked items", "shop"),
	def("check_item", "Check off an item", "shop", { input: needsId }),
	def("ensure_inbox", "Make sure the inbox exists", "plan", { palette: false }),
	def("start_cooking", "Start cooking", "cook", { available: () => false }),
])

test("lists available actions that need no input, with their shortcut, in catalogue order", () => {
	const items = paletteItems(registry, { screen: createScreenContext(), query: "" })
	expect(items).toEqual([
		{ name: "open_plan", title: "Go to Plan", phase: "ui", shortcut: "p" },
		{ name: "open_shopping", title: "Go to Shopping", phase: "ui" },
		{ name: "clear_checked", title: "Clear checked items", phase: "shop" },
	])
})

test("typing narrows by every word of the title, ignoring case", () => {
	const items = paletteItems(registry, { screen: createScreenContext(), query: "go sho" })
	expect(items.map((item) => item.name)).toEqual(["open_shopping"])
})
