// The read path end to end without React: the fake backend's wire answer, the edge parse, the
// mapping into lines, and the sections a screen draws from them.
import { expect, test } from "vitest"
import { api } from "@/backend"
import { createFakeBackend } from "@/backend/fake"
import { sharedListSchema } from "@/backend/schemas/shared-list"
import { activeListSchema } from "@/backend/schemas/shopping"
import { seedHousehold } from "../../../fixtures/household"
import { SHARE_TOKEN, seedShopping } from "../../../fixtures/household/shopping"
import { toGrocery, toGroceryList } from "./data"
import { ADDED_BY_YOU, sectionsFor } from "./rules"

async function seededList() {
	const fake = createFakeBackend()
	seedShopping(fake.db, seedHousehold(fake.db))
	const raw = await fake.client.query(api.shoppingLists.getActiveListByHousehold, {})
	return { fake, list: toGroceryList(activeListSchema.parse(raw)) }
}

test("the seeded list reads as aisles in store-walk order", async () => {
	const { list } = await seededList()
	expect(list.grouping).toBe("aisle")
	expect(sectionsFor(list.lines, "aisle").map((s) => [s.title, s.done, s.total])).toEqual([
		["Produce", 0, 4],
		["Bakery", 0, 1],
		["Meat", 0, 1],
		["Seafood", 1, 1],
		["Dairy", 0, 1],
		["Pantry", 1, 2],
		["Frozen", 0, 1],
		["Household", 1, 1],
	])
})

test("by recipe, limes sit under both meals with each meal's amount, hand-added lines last", async () => {
	const { list } = await seededList()
	const sections = sectionsFor(list.lines, "recipe")
	expect(sections.map((s) => s.title)).toEqual([
		"Fish tacos with lime slaw",
		"Lemon herb chicken",
		"Black bean chilli",
		ADDED_BY_YOU,
	])
	const limes = sections.flatMap((s) =>
		s.rows
			.filter((r) => r.line.name === "Limes")
			.map((r) => [s.title, ...r.amounts.map(({ value }) => value)]),
	)
	expect(limes).toEqual([
		["Fish tacos with lime slaw", 3],
		["Lemon herb chicken", 1],
	])
	expect(sections.at(-1)?.rows.map((r) => r.line.name)).toEqual(["Frozen peas", "Kitchen paper"])
})

test("no open list reads as an empty list with no id", () => {
	expect(toGroceryList(null)).toEqual({ lines: [], grouping: "aisle" })
})

test("a lowercase stored name is raised, the hydrated visual name wins, and its photo is used", () => {
	const parse = (item: Record<string, unknown>) =>
		toGrocery(
			activeListSchema.parse({
				list: { _id: "l" },
				items: [{ _id: "i", _creationTime: 1, ...item }],
			})?.items[0] as never,
		)
	expect(parse({ name: "red onion" }).name).toBe("Red onion")
	expect(
		parse({
			name: "onion",
			ingredientVisual: { displayName: "Red onions", imageUrl: "https://x/onion.png" },
		}),
	).toMatchObject({
		name: "Red onions",
		imageUrl: "https://x/onion.png",
	})
})

test("parts without a total arrive as the line's amounts", () => {
	const parsed = activeListSchema.parse({
		list: { _id: "l" },
		items: [
			{
				_id: "i",
				_creationTime: 1,
				name: "garlic",
				amounts: [{ amount: 3, unit: "cloves" }, { amount: 2 }],
			},
		],
	})
	expect(toGroceryList(parsed).lines[0]?.amounts).toEqual([
		{ value: 3, unit: "cloves" },
		{ value: 2, unit: undefined },
	])
})

test("the shared list reads through its token, and an unknown token leads nowhere", async () => {
	const { fake } = await seededList()
	const shared = sharedListSchema.parse(
		await fake.client.query(api.shoppingLists.getByShareToken, { shareToken: SHARE_TOKEN }),
	)
	expect(shared?.household?.name).toBe("Ana's Kitchen")
	expect(shared?.list).not.toHaveProperty("shareToken")
	expect(
		await fake.client.query(api.shoppingLists.getByShareToken, { shareToken: "nope" }),
	).toBeNull()
})
