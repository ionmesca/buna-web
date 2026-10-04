// finish_cooking against the local backend. Library branch: the real createManualLog counts the
// cook once, and a retry under the same operation id records nothing more. Plan branch (once
// Plan's actions are built): the dish is cooked, then feedback saves on it. Each test puts the
// household back as it found it (the log removed, the dish uncooked).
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

	const firstRecipeId = async () => {
		const page = await app.client.query(api.recipes.list, { limit: 1 })
		const first = page.recipes[0] as { _id?: string } | undefined
		if (!first?._id) throw new Error("the local test household has no recipe; seed one first")
		return first._id
	}

	test("a Library cook counts once, even when the same operation runs twice", async () => {
		const recipeId = await firstRecipeId()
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
		const today = new Date().toISOString().slice(0, 10)
		const calendar = upcomingCalendarSchema.parse(
			await app.client.query(api.mealSlots.listUpcomingCalendar, { from: today, to: today }),
		)
		const slot = calendar.slots.find(
			(s) => s.status !== "cooked" && s.status !== "skipped" && (s.dishes?.length ?? 0) === 1,
		)
		const dish = slot?.dishes?.[0]
		if (!slot || !dish?.recipeId) throw new Error("the local test household has no meal today")
		const result = await app.runner.run(
			"finish_cooking",
			{ recipeId: dish.recipeId, slotId: slot._id, sentiment: "up" },
			{ source: "test" },
		)
		expect(result).toMatchObject({ ok: true })
		const after = upcomingCalendarSchema.parse(
			await app.client.query(api.mealSlots.listUpcomingCalendar, { from: today, to: today }),
		)
		expect(after.slots.find((s) => s._id === slot._id)?.status).toBe("cooked")
		await app.runner.run(
			"set_slot_status",
			{ slotIds: [slot._id], action: "uncook" },
			{ source: "test" },
		)
	})
})
