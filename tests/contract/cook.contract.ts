// finish_cooking against the local backend. Library branch: the real createManualLog counts the
// cook once, and a retry under the same operation id records nothing more. Plan branch (once
// Plan's actions are built): on a dinner of its own, the dish is cooked, then feedback saves on it.
// Each test puts the household back as it found it (the log removed, the dinner uncooked and gone).
import { afterAll, beforeAll, describe, expect, test } from "vitest"
import { api, type Id } from "@/backend"
import { cookLogsSchema, cookRecipeAnswer, upcomingCalendarSchema } from "@/backend/schemas/cook"
import { createScreenContext } from "@/context"
import { planActions } from "@/domains/plan"
import { type ContractApp, contractApp, contractSkipReason } from "./_harness"

const skip = await contractSkipReason()
if (skip) console.info(`cook contract skipped: ${skip}`)

const planBuilt = planActions.every(
	(def) => def.available?.({ screen: createScreenContext() }) ?? true,
)

describe.skipIf(skip !== null)("finish_cooking on the local backend", () => {
	let app: ContractApp
	beforeAll(async () => {
		app = await contractApp()
	})
	afterAll(() => app?.close())

	const recipe = async (id: string) =>
		cookRecipeAnswer.parse(await app.client.query(api.recipes.getById, { id: id as Id<"recipes"> }))

	// A recipe of the test's own (the seeded lane may have just been reset), removed afterwards.
	let recipeId: string
	beforeAll(async () => {
		const created = (await app.client.mutation(api.recipes.create, {
			title: `Contract cook ${Date.now()}`,
			ingredients: [{ raw: "1 egg", name: "egg", amount: 1 }],
			steps: [{ text: "Boil for 7 minutes." }],
		})) as { id: string }
		recipeId = created.id
	})
	afterAll(async () => {
		if (recipeId) await app.client.mutation(api.recipes.remove, { id: recipeId as Id<"recipes"> })
	})

	test("a Library cook counts once, even when the same operation runs twice", async () => {
		const before = (await recipe(recipeId))?.timesMade ?? 0
		const operationId = `contract-cook-${Date.now()}`
		const run = () =>
			app.runner.run(
				"finish_cooking",
				{ recipeId, sentiment: "up", note: "Contract cook" },
				{ source: "test", operationId },
			)
		expect(await run()).toMatchObject({ ok: true })
		expect(await run()).toMatchObject({ ok: true })
		expect((await recipe(recipeId))?.timesMade).toBe(before + 1)

		const logs = cookLogsSchema.parse(
			await app.client.query(api.cookLogs.listCookLogs, {
				recipeId: recipeId as Id<"recipes">,
				eventType: "manual",
				limit: 5,
			}),
		)
		const mine = logs.events.find((event) => event.note === "Contract cook")
		expect(mine).toMatchObject({ metadata: { sentiment: "up" } })
		if (mine)
			await app.client.mutation(api.cookLogs.removeManualLog, {
				eventId: mine._id as Id<"cookLogs">,
			})
		expect((await recipe(recipeId))?.timesMade).toBe(before)
	})

	test.runIf(planBuilt)("a planned dish is cooked first, then its feedback saves", async () => {
		// Its own dinner, eleven days out (a day no seed uses), removed again at the end.
		const day = new Date(Date.now() + 11 * 86_400_000).toISOString().slice(0, 10)
		await app.client.mutation(api.mealSlots.upsertCalendarSlots, {
			slots: [
				{ date: day, mealType: "dinner", status: "accepted", recipeId: recipeId as Id<"recipes"> },
			],
		})
		const calendar = async () =>
			upcomingCalendarSchema.parse(
				await app.client.query(api.mealSlots.listUpcomingCalendar, { from: day, to: day }),
			)
		const slot = (await calendar()).slots.find((s) => s.mealType === "dinner")
		if (!slot) throw new Error("the contract dinner did not land")
		try {
			const result = await app.runner.run(
				"finish_cooking",
				{ recipeId, slotId: slot._id, sentiment: "up", note: "Contract dinner" },
				{ source: "test" },
			)
			expect(result).toMatchObject({ ok: true })
			const after = (await calendar()).slots.find((s) => s._id === slot._id)
			expect(after?.status).toBe("cooked")
			expect(after?.dishes?.[0]).toMatchObject({
				status: "cooked",
				feedback: { sentiment: "up", note: "Contract dinner" },
			})
		} finally {
			await app.runner.run(
				"set_slot_status",
				{ slotIds: [slot._id], action: "uncook" },
				{ source: "test" },
			)
			await app.client.mutation(api.mealSlots.deleteSlot, { slotId: slot._id as Id<"mealSlots"> })
		}
	})
})
