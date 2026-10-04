// finish_cooking end to end on the fake backend, through the runner. The Library branch writes one
// cook log; the Plan branch cooks the dish through Plan's set_slot_status and only then saves the
// feedback through save_cook_feedback. Retries and double taps record one cook either way.
// The Plan branch needs Plan's handlers (S3); until they are built it is skipped, by name.
import { describe, expect, test } from "vitest"
import { createRegistry, createRunner, undoRun } from "@/actions"
import {
	createFakeBackend,
	type FakeDb,
	type FakeHandlers,
	fakeDomainError,
	fakeHandlers,
} from "@/backend/fake"
import { createScreenContext } from "@/context"
import { planActions } from "@/domains/plan"
import { seedHousehold } from "../../../fixtures/household"
import { cookFixtureHandlers, seedCook } from "../../../fixtures/household/cook"
import { cookActions } from "./index"
import { addDays } from "./rules"

function setup(handlers: FakeHandlers = {}) {
	const fake = createFakeBackend({
		handlers: { ...fakeHandlers, ...cookFixtureHandlers, ...handlers },
	})
	const cook = seedCook(fake.db, seedHousehold(fake.db), Date.now())
	const runner = createRunner({
		registry: createRegistry([...cookActions, ...planActions, undoRun]),
		client: fake.client,
		screen: createScreenContext(),
	})
	const timesMade = (id: string) => fake.db.get(id)?.timesMade
	const logs = (recipeId: string, eventType: string) =>
		fake.db.all("cookLogs").filter((l) => l.recipeId === recipeId && l.eventType === eventType)
	const dish = (slotId: string, dishId: string) =>
		((fake.db.get(slotId)?.dishes ?? []) as Array<Record<string, unknown>>).find(
			(d) => d.dishId === dishId,
		)
	return { fake, cook, runner, timesMade, logs, dish }
}

const finish = (input: Record<string, unknown>, operationId?: string) =>
	["finish_cooking", input, { source: "pointer" as const, operationId }] as const

describe("a cook from the Library", () => {
	test("records one cook log carrying the note and the thumb, and counts once", async () => {
		const { runner, cook, timesMade, logs } = setup()
		const { limeWater } = cook.recipes
		const result = await runner.run(
			...finish({ recipeId: limeWater, sentiment: "up", note: "  Needs more mint  " }),
		)
		expect(result).toMatchObject({ ok: true, summary: "Cooked" })
		expect(timesMade(limeWater)).toBe(1)
		expect(logs(limeWater, "manual")).toMatchObject([
			{ note: "Needs more mint", metadata: { sentiment: "up" } },
		])
	})

	test("Skip records the cook with no note and no thumb", async () => {
		const { runner, cook, logs } = setup()
		await runner.run(...finish({ recipeId: cook.recipes.ragu }))
		const [log] = logs(cook.recipes.ragu, "manual")
		expect(log?.note).toBeUndefined()
		expect(log?.metadata).toBeUndefined()
	})

	test("a lost answer is retried under the same key and still counts once", async () => {
		const { fake, runner, cook, timesMade, logs } = setup()
		fake.dropNextAnswer("cookLogs:createManualLog")
		const result = await runner.run(
			...finish({ recipeId: cook.recipes.pancakes, sentiment: "down" }),
		)
		expect(result).toMatchObject({ ok: true })
		expect(timesMade(cook.recipes.pancakes)).toBe(12)
		expect(logs(cook.recipes.pancakes, "manual")).toHaveLength(2) // the seeded one and this one
	})

	test("a double tap on Save, one operation, records one cook", async () => {
		const { runner, cook, timesMade } = setup()
		const input = { recipeId: cook.recipes.rice }
		const results = await Promise.all([
			runner.run(...finish(input, "done-screen-1")),
			runner.run(...finish(input, "done-screen-1")),
		])
		expect(results.map((r) => r.ok)).toEqual([true, true])
		expect(timesMade(cook.recipes.rice)).toBe(5)
	})

	test("Retry after a refusal records the cook once", async () => {
		const { fake, runner, cook, timesMade } = setup()
		fake.failNext("cookLogs:createManualLog", fakeDomainError("server_busy", "Try again."))
		const first = await runner.run(...finish({ recipeId: cook.recipes.curry }, "done-2"))
		expect(first).toMatchObject({ ok: false, outcome: "rejected" })
		expect(timesMade(cook.recipes.curry)).toBe(2)
		expect(await runner.run(...finish({ recipeId: cook.recipes.curry }, "done-2"))).toMatchObject({
			ok: true,
		})
		expect(timesMade(cook.recipes.curry)).toBe(3)
	})

	test("a dish without its meal is refused before anything is sent", async () => {
		const { runner, cook, timesMade } = setup()
		const result = await runner.run(...finish({ recipeId: cook.recipes.rice, dishId: "dish_rice" }))
		expect(result).toMatchObject({ ok: false, code: "invalid_input", outcome: "not_sent" })
		expect(timesMade(cook.recipes.rice)).toBe(4)
	})
})

const planBuilt = planActions.every(
	(def) => def.available?.({ screen: createScreenContext() }) ?? true,
)
if (!planBuilt)
	console.info("finish_cooking's Plan branch skipped: Plan's actions are not built yet (S3)")

describe.skipIf(!planBuilt)("a cook of a planned meal", () => {
	test("cooks the dish, then saves the thumb and note on it; the slot owns the count", async () => {
		const { runner, cook, timesMade, logs, dish } = setup()
		const { tonight } = cook.slots
		const result = await runner.run(
			...finish({
				recipeId: cook.recipes.pancakes,
				slotId: tonight,
				sentiment: "up",
				note: "Crisp",
			}),
		)
		expect(result).toMatchObject({ ok: true })
		expect(dish(tonight, cook.dishes.pancakes)).toMatchObject({
			status: "cooked",
			feedback: { sentiment: "up", note: "Crisp" },
		})
		expect(timesMade(cook.recipes.pancakes)).toBe(12)
		expect(logs(cook.recipes.pancakes, "manual")).toHaveLength(1) // only the seeded one
	})

	test("with no thumb and no note, only the cook is written", async () => {
		const { runner, cook, dish } = setup()
		const { tonight } = cook.slots
		await runner.run(...finish({ recipeId: cook.recipes.pancakes, slotId: tonight }))
		expect(dish(tonight, cook.dishes.pancakes)).toMatchObject({ status: "cooked" })
		expect(dish(tonight, cook.dishes.pancakes)?.feedback).toBeUndefined()
	})

	test("a dinner of two dishes marks only the dish that was cooked", async () => {
		const { runner, cook, dish } = setup()
		const { curryNight } = cook.slots
		await runner.run(
			...finish({ recipeId: cook.recipes.rice, slotId: curryNight, dishId: cook.dishes.rice }),
		)
		expect(dish(curryNight, cook.dishes.rice)?.status).toBe("cooked")
		expect(dish(curryNight, cook.dishes.curry)?.status).toBe("accepted")
	})

	test("a dish another member swapped while Cook was open is refused, and nothing is written", async () => {
		const { fake, runner, cook, timesMade, dish } = setup()
		const { curryNight } = cook.slots
		swapDish(fake.db, curryNight, cook.dishes.rice, cook.recipes.pancakes)
		const result = await runner.run(
			...finish({
				recipeId: cook.recipes.rice,
				slotId: curryNight,
				dishId: cook.dishes.rice,
				sentiment: "up",
			}),
		)
		expect(result).toMatchObject({
			ok: false,
			code: "dish_changed",
			message: "Someone changed this dish on the plan, so it wasn't marked cooked.",
		})
		expect(dish(curryNight, cook.dishes.rice)).toEqual({
			dishId: cook.dishes.rice,
			recipeId: cook.recipes.pancakes,
			status: "accepted",
		})
		expect(timesMade(cook.recipes.pancakes)).toBe(11)
		expect(timesMade(cook.recipes.rice)).toBe(4)
	})

	test("a swap that lands between Cook's read and its write is refused by the meal's version", async () => {
		const ids: { slot?: string; dish?: string; recipe?: string } = {}
		const cookSlot = cookFixtureHandlers["mealSlots:setSlotStatus"]
		const { runner, cook, timesMade, dish } = setup({
			"mealSlots:setSlotStatus": (ctx, args) => {
				if (ids.slot) swapDish(ctx.db, ids.slot, ids.dish ?? "", ids.recipe ?? "")
				ids.slot = undefined
				return cookSlot?.(ctx, args)
			},
		})
		Object.assign(ids, {
			slot: cook.slots.curryNight,
			dish: cook.dishes.rice,
			recipe: cook.recipes.pancakes,
		})
		const result = await runner.run(
			...finish({
				recipeId: cook.recipes.rice,
				slotId: cook.slots.curryNight,
				dishId: cook.dishes.rice,
			}),
		)
		expect(result).toMatchObject({ ok: false, code: "dish_changed" })
		expect(dish(cook.slots.curryNight, cook.dishes.rice)?.status).toBe("accepted")
		expect(timesMade(cook.recipes.pancakes)).toBe(11)
	})

	test("an unrelated edit to the meal between read and write is read again, and the dish cooked", async () => {
		let touched = false
		const cookSlot = cookFixtureHandlers["mealSlots:setSlotStatus"]
		const { runner, cook, dish } = setup({
			"mealSlots:setSlotStatus": (ctx, args) => {
				const { slotId } = args as { slotId: string }
				if (!touched) ctx.db.patch(slotId, { notes: "Extra rice", updatedAt: Date.now() + 60_000 })
				touched = true
				return cookSlot?.(ctx, args)
			},
		})
		const { curryNight } = cook.slots
		const result = await runner.run(
			...finish({ recipeId: cook.recipes.rice, slotId: curryNight, dishId: cook.dishes.rice }),
		)
		expect(result).toMatchObject({ ok: true })
		expect(dish(curryNight, cook.dishes.rice)?.status).toBe("cooked")
	})

	test("a meal from Plan's History, weeks back, still cooks", async () => {
		const { fake, runner, cook, dish } = setup()
		const old = fake.db.insert("mealSlots", {
			date: addDays(cook.today, -44),
			mealType: "dinner",
			status: "accepted",
			dishes: [{ dishId: "dish_old", recipeId: cook.recipes.rice, status: "accepted" }],
		})
		const result = await runner.run(
			...finish({ recipeId: cook.recipes.rice, slotId: old, dishId: "dish_old" }),
		)
		expect(result).toMatchObject({ ok: true })
		expect(dish(old, "dish_old")?.status).toBe("cooked")
	})

	test("a lost feedback answer is retried without cooking the dish a second time", async () => {
		const { fake, runner, cook, timesMade, dish } = setup()
		const { tonight } = cook.slots
		fake.dropNextAnswer("mealSlots:saveCookFeedback")
		const result = await runner.run(
			...finish({ recipeId: cook.recipes.pancakes, slotId: tonight, sentiment: "down" }),
		)
		expect(result).toMatchObject({ ok: true })
		expect(timesMade(cook.recipes.pancakes)).toBe(12)
		expect(dish(tonight, cook.dishes.pancakes)).toMatchObject({ feedback: { sentiment: "down" } })
	})
})

/** Another member swaps a dish for another recipe: the dish keeps its id, the meal a new version. */
function swapDish(db: FakeDb, slotId: string, dishId: string, recipeId: string) {
	const dishes = (db.get(slotId)?.dishes ?? []) as Array<Record<string, unknown>>
	db.patch(slotId, {
		dishes: dishes.map((d) => (d.dishId === dishId ? { ...d, recipeId } : d)),
		updatedAt: Date.now() + 120_000,
	})
}
