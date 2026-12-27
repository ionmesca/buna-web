// The recipe menu's contract (native RecipeMenu.swift + RecipeReadView): one order everywhere,
// meal verbs only from a plan meal, no Mark as cooked on a plan page, the archived shelf's two rows.
import { expect, test } from "vitest"
import { createScreenContext } from "@/context"
import { recipeActions, recipeMenuItems } from "./index"

const labels = (items: ReturnType<typeof recipeMenuItems>) => items.map((item) => item.label)

test("a planned dish's menu can mark it cooked at the version read, and every entry names an action or what it opens", () => {
	const items = recipeMenuItems({
		recipeId: "r1",
		from: "plan",
		slotId: "s1",
		dishId: "d1",
		version: 77,
		meal: { status: "planned", when: "today" },
	})
	// The meal as read: a swap after the read is refused, so the dish shown is the dish cooked.
	expect(items).toContainEqual(
		expect.objectContaining({
			action: "set_slot_status",
			input: { slotIds: ["s1"], action: "cook", dishId: "d1", expectedVersion: 77 },
		}),
	)
	for (const item of items) {
		if (item.action) expect(item.action).toMatch(/^[a-z][a-z0-9_]{0,29}$/)
		else expect(item.opens).toBeDefined()
	}
})

test("a plan meal reads 'This meal' then 'Recipe', and never offers Add to plan or Mark as cooked", () => {
	const items = recipeMenuItems({
		recipeId: "r1",
		from: "plan",
		slotId: "s1",
		meal: { status: "planned", when: "today" },
		trial: { collectionId: "c-trial", filed: true },
		sourceUrl: "https://example.com/r",
	})
	expect(items.map((item) => [item.section, item.label])).toEqual([
		["meal", "Mark as cooked"],
		["meal", "Skip this meal"],
		["meal", "Remove from plan"],
		["recipe", "In Want to Try"],
		["recipe", "Add to collection"],
		["recipe", "Share recipe"],
		["recipe", "Edit recipe"],
		["recipe", "Archive"],
	])
	expect(items.find((item) => item.key === "want-to-try")).toMatchObject({
		action: "unfile_recipes",
		selected: true,
		input: { collectionId: "c-trial", recipeIds: ["r1"] },
	})
	expect(items.find((item) => item.key === "remove-from-plan")?.destructive).toBe(true)
})

test("one dish of several speaks for the dish; a cooked meal keeps only the recipe verbs", () => {
	const dish = recipeMenuItems({
		recipeId: "r1",
		from: "plan",
		slotId: "s1",
		dishId: "d2",
		date: "2026-09-01",
		meal: { status: "suggested", when: "future", oneOfMany: true },
	})
	expect(labels(dish).slice(0, 2)).toEqual(["Skip this dish", "Remove this dish"])
	// The meal's day rides with Remove, so the plan finds the meal however far back it is.
	expect(dish.find((item) => item.key === "remove-from-plan")?.input).toEqual({
		slotId: "s1",
		dishId: "d2",
		date: "2026-09-01",
	})
	const cooked = recipeMenuItems({
		recipeId: "r1",
		from: "plan",
		slotId: "s1",
		meal: { status: "cooked", when: "past" },
	})
	expect(cooked.every((item) => item.section === "recipe")).toBe(true)
})

test("a Library recipe offers the full recipe menu in native order", () => {
	const items = recipeMenuItems({
		recipeId: "r1",
		from: "library",
		trial: { collectionId: "c-trial", filed: false },
		sourceUrl: "https://example.com/r",
	})
	expect(labels(items)).toEqual([
		"Add to plan",
		"Add to Want to Try",
		"Add to collection",
		"Mark as cooked",
		"Share recipe",
		"Edit recipe",
		"Archive",
	])
	expect(items.filter((item) => item.accelerator).map((item) => item.label)).not.toContain(
		"Share recipe",
	)
	expect(items.find((item) => item.key === "archive")?.input).toEqual({ id: "r1" })
})

test("a collection page adds its remove row; the archived shelf has Restore and Delete forever", () => {
	const filed = recipeMenuItems({
		recipeId: "r1",
		from: "library",
		collection: { id: "c-trial", name: "Want to Try" },
		trial: { collectionId: "c-trial", filed: true },
	})
	expect(labels(filed)).toContain("Remove from Want to Try")
	expect(labels(filed)).not.toContain("In Want to Try")
	const archived = recipeMenuItems({ recipeId: "r1", from: "library", archived: true })
	expect(archived.map((item) => [item.label, item.destructive ?? false])).toEqual([
		["Restore", false],
		["Delete forever", true],
	])
})

test("the recipe actions run with no recipe on screen, less writing one, which is by hand", () => {
	const screen = createScreenContext()
	const available = recipeActions
		.filter((def) => def.available?.({ screen }) ?? true)
		.map((def) => def.name)
	// The demo has the assistant: a new recipe is told to it (New recipe's own tests: draft by hand).
	const byHand = ["create_recipe", "write_recipe"]
	const names = recipeActions.map((def) => def.name)
	expect(available).toEqual(names.filter((name) => !byHand.includes(name)))
})
