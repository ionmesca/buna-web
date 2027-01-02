// What a line of Activity says, kind by kind.
import { expect, test } from "vitest"
import type { Day } from "@/lib/days"
import { activityWords, whoName } from "./activity-words"
import type { ActivityEvent, ActivityKind } from "./types"

// A Sunday.
const TODAY = "2026-10-04" as Day
const dish = (title: string) => ({ recipeId: title, title })

function says(what: ActivityKind, over: Partial<ActivityEvent> = {}): string {
	const dishes = over.dishes ?? []
	const names = over.names ?? []
	const count = Math.max(dishes.length, names.length, 1)
	const { before, dish, after } = activityWords(
		{ id: "e", at: 0, who: { kind: "buna" }, what, count, dishes, names, ...over },
		TODAY,
	)
	return `${before}${dish ? `[${dish.title}]` : ""}${after ?? ""}`
}

test("you are You, a member has a name, and nobody is made up", () => {
	expect(whoName({ kind: "member", name: "Ana", userId: "u1" }, "u1")).toBe("You")
	expect(whoName({ kind: "member", name: "Ana", userId: "u1" }, "u2")).toBe("Ana")
	expect(whoName({ kind: "member", name: "Ana" }, undefined)).toBe("Ana")
	expect(whoName({ kind: "someone" }, "u1")).toBe("Someone")
	expect(whoName({ kind: "buna" }, "u1")).toBe("Buna")
	expect(whoName({ kind: "app", name: "Claude" }, "u1")).toBe("Claude")
	expect(whoName({ kind: "app" }, "u1")).toBe("An agent")
})

test("one meal goes by its dish, two by their names, more by how many", () => {
	const dinner = { mealType: "dinner", date: "2026-10-06" }
	expect(says("planned", { ...dinner, dishes: [dish("Dal")] })).toBe("planned [Dal] for Tuesday")
	expect(says("planned", { dishes: [dish("Dal"), dish("Tacos")] })).toBe("planned Dal and Tacos")
	expect(
		says("planned", { mealType: "dinner", dishes: [dish("Dal"), dish("Tacos"), dish("Pie")] }),
	).toBe("planned 3 dinners")
	expect(says("planned", { count: 7, dishes: [dish("Dal")] })).toBe("planned 7 meals")
	expect(says("planned", { count: 2, mealType: "lunch", dishes: [dish("Dal")] })).toBe(
		"planned 2 lunches",
	)
	expect(says("planned", dinner)).toBe("planned dinner for Tuesday")
	expect(says("planned", { mealType: "brunch" })).toBe("planned a meal")
})

test("what became of a meal", () => {
	const dal = { dishes: [dish("Dal")] }
	expect(says("moved", { ...dal, date: "2026-10-05" })).toBe("moved [Dal] to tomorrow")
	expect(says("moved", dal)).toBe("moved [Dal]")
	expect(says("cleared", dal)).toBe("took [Dal] off the plan")
	expect(says("cleared", { count: 2 })).toBe("took 2 meals off the plan")
	expect(says("confirmed", { ...dal, date: "2026-10-04" })).toBe("kept [Dal] for today")
	expect(says("skipped", dal)).toBe("skipped [Dal]")
	expect(says("cooked", dal)).toBe("cooked [Dal]")
	expect(says("loved", dal)).toBe("loved [Dal]")
})

test("a swap names both dishes, and the day while it is near", () => {
	const swap = { was: "Tacos", dishes: [dish("Dal")] }
	expect(says("swapped", { ...swap, date: "2026-10-08" })).toBe(
		"swapped Thursday's Tacos for [Dal]",
	)
	expect(says("swapped", { ...swap, date: "2026-10-04" })).toBe("swapped today's Tacos for [Dal]")
	expect(says("swapped", { ...swap, date: "2026-10-30" })).toBe("swapped Tacos for [Dal]")
	expect(says("swapped", { dishes: [dish("Dal")] })).toBe("swapped [Dal]")
	expect(says("swapped", { count: 3, mealType: "dinner" })).toBe("swapped 3 dinners")
})

test("recipes and collections", () => {
	const dal = { dishes: [dish("Dal")] }
	expect(says("saved", dal)).toBe("saved [Dal]")
	expect(says("saved", { count: 12 })).toBe("saved 12 recipes")
	expect(says("edited", dal)).toBe("edited [Dal]")
	expect(says("deletedRecipe", dal)).toBe("archived [Dal]")
	expect(says("filed", { ...dal, collection: "Soups" })).toBe("added [Dal] to Soups")
	expect(says("filed", { count: 3 })).toBe("added 3 recipes to a collection")
	expect(says("createdCollection", { names: ["Soups"] })).toBe("made the collection Soups")
	expect(says("deletedCollection")).toBe("deleted a collection")
	expect(says("deletedCollection", { names: ["A", "B"] })).toBe("deleted 2 collections")
})

test("up to three things by name, more by how many", () => {
	const names = ["Limes", "Rice", "Milk"]
	expect(says("listed", { names: ["Limes"] })).toBe("put Limes on the list")
	expect(says("listed", { names })).toBe("put Limes, Rice and Milk on the list")
	expect(says("listed", { names, count: 6 })).toBe("put 6 things on the list")
	expect(says("stocked", { names: ["Limes", "Rice"] })).toBe("put Limes and Rice in the pantry")
	expect(says("unlisted", { names: ["Limes"] })).toBe("took Limes off the list")
	expect(says("ticked", { names: ["Limes"] })).toBe("ticked off Limes")
	expect(says("unstocked")).toBe("took something out of the pantry")
})

test("an agent that set the kitchen up, or changed what it knows of the household", () => {
	const dinners = { mealType: "dinner" }
	expect(says("setUpKitchen", { ...dinners, count: 0 })).toBe("set up the kitchen")
	expect(says("setUpKitchen", { ...dinners, count: 3 })).toBe(
		"set up the kitchen and planned 3 dinners",
	)
	expect(says("changedHousehold", { names: ["what somebody can't eat"] })).toBe(
		"changed what somebody can't eat",
	)
})
