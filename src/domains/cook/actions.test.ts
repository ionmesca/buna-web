// finish_cooking end to end on the fake backend, through the runner. The Library branch writes one
// cook log; the Plan branch cooks the dish through Plan's set_slot_status and only then saves the
// feedback through save_cook_feedback. Retries and double taps record one cook either way.
// The Plan branch needs Plan's handlers (S3); until they are built it is skipped, by name.
import { describe, expect, test } from "vitest"
import { createRegistry, createRunner, undoRun } from "@/actions"
import { createFakeBackend, fakeDomainError, fakeHandlers } from "@/backend/fake"
import { createScreenContext } from "@/context"
import { planActions } from "@/domains/plan"
import { seedHousehold } from "../../../fixtures/household"
import { cookFixtureHandlers, seedCook } from "../../../fixtures/household/cook"
import { cookActions } from "./index"

function setup() {
	const fake = createFakeBackend({ handlers: { ...fakeHandlers, ...cookFixtureHandlers } })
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
