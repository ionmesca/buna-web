import { makeFunctionReference } from "convex/server"
import { expect, test } from "vitest"
import {
	cleanupPlanningTurn,
	type PlanningSession,
	reportPlanningCleanupFailure,
} from "../../e2e/support/planning-turn.ts"
import { createFakeBackend, fakeHandlers } from "../../src/backend/fake"

const MESSAGE = "Plan lunch on 2026-11-03. Recipe: Journey receipt lunch"
const DATE = "2026-11-03"

async function world(executionState = "settled") {
	const fake = createFakeBackend({
		handlers: {
			...fakeHandlers,
			"agent/chat:listMessages": () => ({
				messages: [{ role: "user", content: MESSAGE, runId: "planning-test", executionState }],
			}),
		},
	})
	const session: PlanningSession = {
		query: <T>(path: string, args: unknown = {}) =>
			fake.client.query(
				makeFunctionReference<"query">(path),
				args as Record<string, unknown>,
			) as Promise<T>,
		mutation: <T>(path: string, args: unknown = {}) =>
			fake.client.mutation(
				makeFunctionReference<"mutation">(path),
				args as Record<string, unknown>,
			) as Promise<T>,
	}
	await session.mutation("mealSlots:replaceSlot", {
		slot: { date: DATE, mealType: "lunch", title: "Journey receipt lunch", status: "accepted" },
		changeRunId: "planning-test",
	})
	return { fake, session }
}

async function lunch(session: PlanningSession) {
	return session.query<{ slots: unknown[] }>("mealSlots:listUpcomingCalendar", {
		from: DATE,
		to: DATE,
	})
}

test.each(["queued", "running"])("a %s timeout still attempts Undo", async (state) => {
	const active = await world(state)
	await expect(
		cleanupPlanningTurn(active.session, { message: MESSAGE, timeoutMs: 10 }),
	).rejects.toThrow()
	expect((await lunch(active.session)).slots).toEqual([])
})

test.each(["settled", "failed"])("a %s turn undoes its own isolated lunch", async (state) => {
	const active = await world(state)
	await cleanupPlanningTurn(active.session, { message: MESSAGE })
	expect((await lunch(active.session)).slots).toEqual([])
})

test.each(["query rejection", "settlement timeout", "Undo rejection"])(
	"%s is attached without replacing the original assertion",
	async (message) => {
		const original = { message: "original receipt assertion" }
		const errors = [original]
		let report = ""
		await reportPlanningCleanupFailure(new Error(message), {
			errors,
			attach: async (_name, options) => {
				report = String(options?.body)
			},
		})
		expect(errors[0]).toBe(original)
		expect(report).toContain(message)
	},
)

test("cleanup failure is thrown when the test body passed", async () => {
	const failure = new Error("Undo rejected after successful assertions")
	await expect(
		reportPlanningCleanupFailure(failure, {
			errors: [],
			attach: async () => {},
		}),
	).rejects.toBe(failure)
})
