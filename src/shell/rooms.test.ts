// Where a path sits in the frame decides the nav highlight, the + sheet's room and the phone's push
// motion; one answer for all three.
import { describe, expect, test } from "vitest"
import { z } from "zod"
import { type ActionDef, createRegistry, defineAction, type PlusTile, plusTileIn } from "@/actions"
import { createScreenContext } from "@/context"
import { navTypes } from "./nav-motion"
import { placeOf, plusDoors, plusTilesFor, roomAt, underCook } from "./rooms"

describe("placeOf", () => {
	test.each([
		["/plan", "plan", "plan", 0, "frame"],
		["/shopping", "shopping", "shopping", 0, "frame"],
		["/library", "library", "library", 0, "frame"],
		["/library/collections/c1", "library", "library", 1, "frame"],
		["/recipes/r1", "library", "recipe", 2, "frame"],
		["/chat", "chat", null, 0, "frame"],
		["/settings", "settings", null, 0, "frame"],
		["/settings/household", "settings", null, 1, "frame"],
		["/settings/account", "settings", null, 2, "frame"],
		["/settings/delete-account", "settings", null, 3, "frame"],
		["/recipes/r1/cook", null, null, 2, "cook"],
		["/recipes/r1/done", null, null, 2, "cook"],
		["/recipes/r1/edit", null, null, 2, "cover"],
		["/recipes/new", null, null, 2, "cover"],
		["/onboarding/welcome", null, null, 0, "cover"],
		["/shopping/abc123", null, null, 0, "bare"],
		["/sign-in", null, null, 0, "bare"],
		["/claim", null, null, 0, "bare"],
		["/save/banana-bread", null, null, 0, "bare"],
		["/nowhere", null, null, 0, "bare"],
	] as const)("%s → room %s, + room %s, depth %i, %s", (path, room, plusRoom, depth, layer) => {
		expect(placeOf(path)).toMatchObject({ room, plusRoom, depth, layer })
	})
})

const tile = (
	name: string,
	plusTile: PlusTile | readonly PlusTile[],
	available?: () => boolean,
): ActionDef =>
	defineAction({
		name,
		title: name,
		description: "Use when testing.",
		phase: "plan",
		input: z.object({}).strict(),
		effect: "navigate",
		risk: "read",
		confirm: "none",
		idempotent: "natural",
		plusTile,
		available,
		load: async () => ({ default: { run: async () => ({ ok: true, summary: "" }) } }),
	})

describe("Cook, over the page it was opened from", () => {
	const trail = ["/recipes/r1/cook", "/recipes/r1", "/plan"]

	test("the page under it is the nearest one with a frame", () => {
		expect(underCook(trail)).toBe("/recipes/r1")
		expect(underCook(["/plan"])).toBe("/plan")
		expect(underCook(["/recipes/r1/cook"])).toBeUndefined()
		expect(underCook(undefined)).toBeUndefined()
	})

	test("the room marked in the sidebar is the one that waits under it", () => {
		expect(roomAt("/recipes/r1/cook", ["/plan"])).toBe("plan")
		expect(roomAt("/recipes/r1/done", trail)).toBe("library")
		expect(roomAt("/recipes/r1/cook", undefined)).toBeNull()
		expect(roomAt("/shopping", ["/plan"])).toBe("shopping")
	})
})

describe("plusTilesFor", () => {
	const screen = createScreenContext()
	const registry = createRegistry([
		tile("import_recipe", { room: "plan", order: 3, icon: "link", label: "Import" }),
		tile("add_meal", { room: "plan", order: 1, icon: "add", label: "Add a meal" }),
		tile(
			"plan_ahead",
			{ room: "plan", order: 2, icon: "sparkles", label: "Plan ahead" },
			() => false,
		),
		tile("add_item", { room: "shopping", order: 1, icon: "add", label: "Add item" }),
		// One action, a door in two rooms, in its own place in each.
		tile("from_a_recipe", [
			{ room: "shopping", order: 3, icon: "cartPlus", label: "From a recipe" },
			{ room: "recipe", order: 1, icon: "cartPlus", label: "Add missing" },
		]),
		tile("check_receipt", { room: "shopping", order: 2, icon: "receipt", label: "Check receipt" }),
		tile("one", { room: "library", order: 1, icon: "add", label: "1" }),
		tile("two", { room: "library", order: 2, icon: "add", label: "2" }),
		tile("three", { room: "library", order: 3, icon: "add", label: "3" }),
		tile("four", { room: "library", order: 4, icon: "add", label: "4" }),
		tile("five", { room: "library", order: 5, icon: "add", label: "5" }),
	])
	const names = (room: PlusTile["room"] | null) =>
		plusTilesFor(registry, room, screen).map((def) => def.name)

	test("a room offers its own available doors, main first", () => {
		expect(names("plan")).toEqual(["add_meal", "import_recipe"])
		expect(names("shopping")).toEqual(["add_item", "check_receipt", "from_a_recipe"])
		expect(names("recipe")).toEqual(["from_a_recipe"])
		const [door] = plusTilesFor(registry, "recipe", screen)
		expect(door && plusTileIn(door, "recipe")?.label).toBe("Add missing")
	})

	test("at most four doors; a page with no room has none", () => {
		expect(names("library")).toEqual(["one", "two", "three", "four"])
		expect(names(null)).toEqual([])
	})
})

describe("plusDoors", () => {
	const registry = createRegistry([
		tile("import_recipe", { room: "library", order: 1, icon: "link", label: "Import" }),
		tile("new_collection", { room: "library", order: 4, icon: "stack", label: "Collection" }),
		tile("add_to_plan", { room: "recipe", order: 1, icon: "add", label: "Add to plan" }),
		tile("add_missing", { room: "recipe", order: 2, icon: "add", label: "Add missing" }),
	])
	const labels = (room: PlusTile["room"] | null, reading: boolean) =>
		plusDoors(registry, room, createScreenContext(), { reading }).map(({ tile }) => tile.label)

	test("a recipe open beside its list puts its own doors first", () => {
		expect(labels("library", false)).toEqual(["Import", "Collection"])
		expect(labels("library", true)).toEqual(["Add to plan", "Add missing", "Import", "Collection"])
		expect(labels("recipe", true)).toEqual(["Add to plan", "Add missing"])
		expect(labels(null, true)).toEqual([])
	})
})

describe("navTypes (route motion)", () => {
	const base = {
		pathChanged: true,
		source: null,
		frame: "mobile",
		reducedMotion: false,
		touchPop: false,
	} as const

	test("the phone pushes into a deep page and pops back out", () => {
		expect(navTypes({ ...base, fromPath: "/library", toPath: "/recipes/r1" })).toEqual([
			"nav-forward",
		])
		expect(navTypes({ ...base, fromPath: "/recipes/r1", toPath: "/library" })).toEqual(["nav-back"])
		// A page under the Library leads to a recipe too.
		for (const page of ["/library/activity", "/library/collections/c1"]) {
			expect(navTypes({ ...base, fromPath: page, toPath: "/recipes/r1" })).toEqual(["nav-forward"])
			expect(navTypes({ ...base, fromPath: "/recipes/r1", toPath: page })).toEqual(["nav-back"])
		}
	})

	test("rooms switch at once, and search changes never animate", () => {
		expect(navTypes({ ...base, fromPath: "/plan", toPath: "/shopping" })).toBe(false)
		expect(navTypes({ ...base, fromPath: "/plan", toPath: "/plan", pathChanged: false })).toBe(
			false,
		)
	})

	test("desktop, reduced motion, keys, the palette and a touch back gesture never animate", () => {
		const deep = { ...base, fromPath: "/library", toPath: "/library/collections/c1" }
		expect(navTypes({ ...deep, frame: "desktop" })).toBe(false)
		expect(navTypes({ ...deep, reducedMotion: true })).toBe(false)
		expect(navTypes({ ...deep, source: "keyboard" })).toBe(false)
		expect(navTypes({ ...deep, source: "palette" })).toBe(false)
		expect(navTypes({ ...deep, touchPop: true })).toBe(false)
		expect(navTypes({ ...deep, source: "pointer" })).toEqual(["nav-forward"])
	})

	test("Cook comes up over the page and goes down to it, in both frames; its own pages change at once", () => {
		const up = { ...base, fromPath: "/plan", toPath: "/recipes/r1/cook" }
		const down = { ...base, fromPath: "/recipes/r1/done", toPath: "/plan" }
		for (const frame of ["mobile", "desktop"] as const) {
			expect(navTypes({ ...up, frame })).toEqual(["cook-up"])
			expect(navTypes({ ...down, frame })).toEqual(["cook-down"])
		}
		expect(navTypes({ ...up, source: "keyboard" })).toBe(false)
		expect(navTypes({ ...up, reducedMotion: true })).toBe(false)
		expect(navTypes({ ...down, touchPop: true })).toBe(false)
		expect(navTypes({ ...base, fromPath: "/recipes/r1/cook", toPath: "/recipes/r1/done" })).toBe(
			false,
		)
	})

	test("covers and public pages are not pushed", () => {
		expect(navTypes({ ...base, fromPath: "/recipes/r1", toPath: "/recipes/r1/edit" })).toBe(false)
		expect(navTypes({ ...base, fromPath: undefined, toPath: "/recipes/r1" })).toBe(false)
	})
})
