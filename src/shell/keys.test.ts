// How keys read and how the palette orders what it offers (F45, F82).
import { afterEach, describe, expect, it, vi } from "vitest"
import type { PaletteItem } from "@/actions"
import { isApple, keyCaps, paletteGroups } from "./keys"

afterEach(() => vi.unstubAllGlobals())

describe("key caps", () => {
	it("say ⌘ on Apple keyboards and Ctrl elsewhere, from one platform test", () => {
		vi.stubGlobal("navigator", { platform: "MacIntel", userAgent: "" })
		expect(isApple()).toBe(true)
		expect(keyCaps("mod+k")).toEqual(["⌘", "K"])
		vi.stubGlobal("navigator", {
			platform: "",
			userAgentData: { platform: "Windows" },
			userAgent: "",
		})
		expect(keyCaps("mod+k")).toEqual(["Ctrl", "K"])
		expect(keyCaps("?")).toEqual(["?"])
		expect(keyCaps("p")).toEqual(["P"])
	})
})

describe("the palette's order", () => {
	const item = (name: string, phase: PaletteItem["phase"]): PaletteItem => ({
		name,
		title: name,
		phase,
	})

	it("puts Go to first, the rooms at its head and the account actions last, so Enter at rest opens a room", () => {
		const groups = paletteGroups([
			item("sign_out", "ui"),
			item("start_fresh_household", "ui"),
			item("new_chat", "ui"),
			item("open_activity", "orient"),
			item("go_settings", "orient"),
			item("go_plan", "orient"),
			item("go_shopping", "orient"),
			item("add_meal", "plan"),
		])
		expect(groups.map((group) => group.heading)).toEqual(["Go to", "Plan", "Actions"])
		expect(groups[0]?.items.map((entry) => entry.name)).toEqual([
			"go_plan",
			"go_shopping",
			"open_activity",
			"go_settings",
		])
		expect(groups.at(-1)?.items.map((entry) => entry.name)).toEqual([
			"new_chat",
			"sign_out",
			"start_fresh_household",
		])
	})
})
