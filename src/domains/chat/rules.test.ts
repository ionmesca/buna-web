// Change and result decoding, and per-run grouping (agent-result-card.md › Grouping and Undo).
import { describe, expect, test } from "vitest"
import { resultDetail } from "./card-detail"
import { changedKeys, changeFromWire, groupChanges, resultFromWire } from "./rules"

describe("a change from the wire", () => {
	test("keeps the run that wrote it, over the turn's run", () => {
		const memory = changeFromWire(
			{
				kind: "memory_update",
				runId: "turn_1",
				actionRunId: "reflect_9",
				summary: "Memory updated: people",
			},
			"turn_1",
		)
		expect(memory.runId).toBe("reflect_9")
	})

	test("borrows the turn's run when it names none, and is still kept without any", () => {
		expect(changeFromWire({ kind: "plan_slot" }, "turn_1").runId).toBe("turn_1")
		expect(changeFromWire({ kind: "plan_slot" }).runId).toBe("")
	})

	test("reads list items from either key and skips nameless ones", () => {
		const change = changeFromWire({
			kind: "add_shopping_items",
			items: [{ name: "basil", amount: 1, unit: "bunch" }, { amount: 2 }],
		})
		expect(change.items).toEqual([{ name: "basil", amount: 1, unit: "bunch" }])
	})

	test("has the same identity live and durable, so a card never shows twice", () => {
		const live = changeFromWire({
			kind: "plan_slot",
			runId: "r1",
			slotId: "s1",
			date: "2026-10-06",
		})
		const durable = changeFromWire({ kind: "plan_slot", slotId: "s1", date: "2026-10-06" }, "r1")
		expect(live.id).toBe(durable.id)
	})
})

describe("grouping a turn's changes", () => {
	const plan = (slotId: string) => changeFromWire({ kind: "plan_slot", slotId }, "run_a")

	test("four planned dinners make one group with one Undo all", () => {
		const groups = groupChanges([plan("1"), plan("2"), plan("3"), plan("4")])
		expect(groups).toHaveLength(1)
		expect(groups[0]).toMatchObject({ runId: "run_a", showsUndo: true, undoLabel: "Undo all" })
	})

	test("an undo receipt sits alone and offers no Undo", () => {
		const undo = changeFromWire({ kind: "undo", summary: "Put Friday back" }, "run_a")
		const groups = groupChanges([plan("1"), undo])
		expect(groups.map((g) => [g.undoable, g.showsUndo])).toEqual([
			[true, true],
			[false, false],
		])
	})

	test("a run in which nothing was applied offers no Undo; one that did something does", () => {
		const failed = changeFromWire({ kind: "add_shopping_items", operation: "failed" }, "run_a")
		const partly = changeFromWire(
			{
				kind: "shopping_sync",
				operation: "failed",
				shoppingItems: [{ itemId: "item_1", name: "limes" }],
			},
			"run_a",
		)
		expect(groupChanges([failed])[0]?.showsUndo).toBe(false)
		expect(groupChanges([partly])[0]?.showsUndo).toBe(true)
		expect(groupChanges([plan("1"), failed])[0]?.showsUndo).toBe(true)
	})

	test("a memory write keeps its own run and says what it undoes", () => {
		const memory = changeFromWire({ kind: "memory_update", actionRunId: "reflect_1" }, "run_a")
		const groups = groupChanges([plan("1"), memory])
		expect(groups.map((g) => [g.runId, g.undoLabel])).toEqual([
			["run_a", "Undo this"],
			["reflect_1", "Undo this memory"],
		])
		expect(groups[1]?.background).toHaveLength(1)
	})

	test("a list sync is detail under the meal it followed, but primary on its own", () => {
		const sync = changeFromWire({ kind: "shopping_sync" }, "run_a")
		const [withMeal] = groupChanges([plan("1"), sync])
		expect(withMeal?.primary.map((c) => c.kind)).toEqual(["plan_slot"])
		expect(withMeal?.detail.map((c) => c.kind)).toEqual(["shopping_sync"])
		const [alone] = groupChanges([sync])
		expect(alone?.primary.map((c) => c.kind)).toEqual(["shopping_sync"])
	})

	test("a change with no run anywhere still renders, without Undo", () => {
		const [group] = groupChanges([changeFromWire({ kind: "plan_slot" })])
		expect(group).toMatchObject({ runId: "", showsUndo: false })
		expect(group?.changes).toHaveLength(1)
	})
})

describe("a result card from the wire", () => {
	const card = {
		id: "rec_1",
		state: "recommended",
		title: "Lentil curry",
		recipeSlug: "lentil-curry",
		allowedActions: ["inspect", "accept"],
		actions: [
			{
				id: "accept",
				label: "Use",
				mutation: "agent/proposals:acceptRecommendation",
				args: { recommendationId: "rec_1" },
			},
		],
	}

	test("offers accept only when the backend supplied it", () => {
		expect(resultFromWire(card)?.accept).toEqual({ recommendationId: "rec_1", label: "Use" })
		expect(resultFromWire({ ...card, allowedActions: ["inspect"] })?.accept).toBeUndefined()
		const other = { ...card, actions: [{ id: "accept", mutation: "something:else", args: {} }] }
		expect(resultFromWire(other)?.accept).toBeUndefined()
	})

	test("is a recipe recommendation when it names a recipe but no kind", () => {
		expect(resultFromWire(card)).toMatchObject({
			kind: "recipe_recommendation",
			state: "recommended",
		})
	})

	test("is dropped without an id, a title or a state", () => {
		expect(resultFromWire({ ...card, id: undefined })).toBeNull()
		expect(resultFromWire({ ...card, title: "" })).toBeNull()
		expect(resultFromWire({ ...card, state: undefined })).toBeNull()
	})

	test("reads the recipe from a nested target", () => {
		const nested = {
			id: "p1",
			state: "proposed",
			title: "Swap Friday",
			target: { kind: "plan_slot", slotId: "s9" },
		}
		expect(resultFromWire(nested)).toMatchObject({
			kind: "plan_slot",
			slotId: "s9",
			state: "proposed",
		})
	})
})

test("a card's detail line: the backend's words, a day on the wire as a weekday, the meal when none", () => {
	expect(
		resultDetail({ subtitle: "Dinner · 2026-10-04 · A grounded place to start tonight" }, "en-GB"),
	).toBe("Dinner · Sun · A grounded place to start tonight")
	expect(resultDetail({ mealType: "dinner", date: "2026-10-09", reason: "Quick" }, "en-GB")).toBe(
		"Dinner Fri · Quick",
	)
	expect(resultDetail({ subtitle: "Order 2026-13-40" }, "en-GB"), "not a day").toBe(
		"Order 2026-13-40",
	)
	expect(resultDetail({}, "en-GB")).toBe("")
})

test("a change names the rows it touched; undoing and staples left off a list light nothing", () => {
	const keys = (raw: Record<string, unknown>) => changedKeys(changeFromWire(raw))
	expect(keys({ kind: "plan_slot", date: "2026-12-26", mealType: "Dinner" })).toEqual([
		"2026-12-26:dinner",
	])
	const items = [{ itemId: "i1", name: "Limes" }, { name: "Garlic" }]
	expect(keys({ kind: "shopping_add", items })).toEqual(["i1"])
	expect(keys({ kind: "pantry_update", items })).toEqual(["i1"])
	expect(keys({ kind: "shopping_pantry_skip", items })).toEqual([])
	expect(keys({ kind: "undo", items })).toEqual([])
	expect(keys({ kind: "recipe_update", recipeId: "r1" })).toEqual([])
})
