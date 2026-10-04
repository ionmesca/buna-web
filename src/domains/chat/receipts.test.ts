// How receipts read (native AgentReceiptPresentation.swift, word for word).
import { expect, test } from "vitest"
import { chipSummary, receiptOf } from "./receipts"
import { changeFromWire } from "./rules"

const read = (raw: Record<string, unknown>, undone?: boolean) =>
	receiptOf(changeFromWire(raw, "run_1"), undone)

test("a planned dinner reads as the recipe, on the plan, with its day", () => {
	expect(
		read({
			kind: "plan_slot",
			operation: "add",
			recipeTitle: "Lentil curry",
			mealType: "dinner",
			date: "2026-06-26",
		}),
	).toMatchObject({
		title: "Lentil curry",
		subtitle: "Plan · Dinner Fri",
		glyph: "plan",
		status: "applied",
		statusLabel: "Applied",
	})
})

test("one item reads as the item with its amount; several read as a count and the first names", () => {
	expect(
		read({ kind: "add_shopping_items", shoppingItems: [{ name: "a lemon", amount: 2 }] }),
	).toMatchObject({
		title: "Lemon",
		subtitle: "Shopping · 2",
	})
	expect(
		read({
			kind: "add_shopping_items",
			shoppingItems: [{ name: "basil" }, { name: "feta" }, { name: "rice" }],
		}),
	).toMatchObject({ title: "Added 3 items", subtitle: "Shopping · Basil, Feta" })
})

test("a failed sync needs attention and never reads as success", () => {
	expect(
		read({ kind: "shopping_sync", operation: "failed", summary: "2 items could not be added" }),
	).toMatchObject({
		title: "Shopping needs attention",
		subtitle: "2 items could not be added",
		status: "attention",
	})
})

test("memory says which way it moved and puts the detail underneath", () => {
	expect(
		read({ kind: "memory_update", summary: "Memory updated: people, household" }),
	).toMatchObject({
		title: "Memory updated",
		subtitle: "People, household",
		glyph: "note",
	})
	expect(read({ kind: "undo", operation: "memory_revert" })).toMatchObject({
		title: "Memory restored",
		status: "restored",
	})
})

test("an undone change reads as undone, whatever it was", () => {
	expect(read({ kind: "plan_slot", recipeTitle: "Lentil curry" }, true)).toMatchObject({
		title: "Undone",
		subtitle: "Reverted",
		status: "undone",
	})
})

test("a slug summary never reaches the title", () => {
	expect(read({ kind: "plan_slot", summary: "plan_slot_added" }).title).toBe("Updated your plan")
})

test("the strip's one line: the day and meal before a planned dish, a verb before items", () => {
	const chip = (raw: Record<string, unknown>, undone?: boolean) =>
		chipSummary(changeFromWire(raw, "run_1"), undone)
	expect(
		chip({
			kind: "plan_slot",
			recipeTitle: "Lentil curry",
			mealType: "Dinner",
			date: "2026-06-26",
		}),
	).toBe("Fri dinner · Lentil curry")
	expect(chip({ kind: "add_shopping_items", shoppingItems: [{ name: "a lemon" }] })).toBe(
		"Added Lemon",
	)
	expect(
		chip({ kind: "add_shopping_items", shoppingItems: [{ name: "basil" }, { name: "feta" }] }),
	).toBe("Added 2 items")
	expect(
		chip({ kind: "update_shopping_items", shoppingItems: [{ name: "milk", checked: true }] }),
	).toBe("Bought Milk")
	expect(
		chip({ kind: "update_shopping_items", shoppingItems: [{ name: "milk", checked: false }] }),
	).toBe("Still needed · Milk")
	expect(chip({ kind: "plan_slot", recipeTitle: "Lentil curry" }, true)).toBe("Undone")
	expect(chip({ kind: "clear_shopping_list" })).toBe("Cleared your list")
})
