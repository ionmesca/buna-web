import { makeFunctionReference } from "convex/server"
import { expect, test } from "vitest"
import {
	cleanupPlanningTurn,
	type PlanningSession,
	reportPlanningCleanupFailure,
} from "../../e2e/support/planning-turn.ts"
import { seedHousehold } from "../../fixtures/household"
import { seedPlan } from "../../fixtures/household/plan"
import { createFakeBackend, fakeHandlers } from "../../src/backend/fake"

const MESSAGE = "Plan dinner for tomorrow (cleanup-test)"
const DATE = "2026-10-05"

async function world(executionState = "settled") {
	const fake = createFakeBackend({
		handlers: {
			...fakeHandlers,
			"agent/chat:listMessages": () => ({
				messages: [{ role: "user", content: MESSAGE, runId: "planning-test", executionState }],
			}),
		},
	})
	const plan = seedPlan(fake.db, seedHousehold(fake.db), "2026-10-04")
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
	const replace = () =>
		session.mutation("mealSlots:replaceSlot", {
			slotId: plan.slots.tomorrowDinner,
			slot: { date: DATE, mealType: "dinner", recipeId: plan.recipes.tofu, status: "accepted" },
			changeRunId: "planning-test",
		})
	return { fake, session, replace }
}

async function suggestion(session: PlanningSession) {
	const calendar = await session.query<{
		slots: Array<{ status: string; recipe: { title: string } }>
	}>("mealSlots:listUpcomingCalendar", { from: DATE, to: DATE })
	return calendar.slots.map((slot) => ({ title: slot.recipe.title, status: slot.status }))
}

test.each(["queued", "running", "failed"])(
	"a %s turn rebuilds the seed before reporting failure",
	async (state) => {
		let active = await world(state)
		const stale = active
		await stale.replace()
		const cleanup = cleanupPlanningTurn(stale.session, {
			message: MESSAGE,
			date: DATE,
			timeoutMs: 10,
			recover: async () => {
				active = await world()
				return active.session
			},
		})
		await expect(cleanup).rejects.toThrow()
		// A late write in the old backend cannot reach the rebuilt lane.
		await stale.replace()
		expect(await suggestion(active.session)).toEqual([
			{ title: "Miso glazed salmon", status: "proposed" },
		])
	},
)

test.each(["query", "undo"])(
	"a rejected %s still restores the seed and reports cleanup failure",
	async (fault) => {
		let active = await world()
		await active.replace()
		const failure = new Error(`${fault} failed`)
		if (fault === "query") active.fake.failQuery("agent/chat:listMessages", failure)
		else active.fake.failNext("changeLog:undoRunPublic", failure)
		await expect(
			cleanupPlanningTurn(active.session, {
				message: MESSAGE,
				date: DATE,
				timeoutMs: 10,
				recover: async () => {
					active = await world()
					return active.session
				},
			}),
		).rejects.toThrow()
		expect(await suggestion(active.session)).toEqual([
			{ title: "Miso glazed salmon", status: "proposed" },
		])
	},
)

test("settled turns undo only their own write and restore the suggestion", async () => {
	const active = await world()
	await active.replace()
	await cleanupPlanningTurn(active.session, {
		message: MESSAGE,
		date: DATE,
		recover: async () => {
			throw new Error("Unexpected lane rebuild")
		},
	})
	expect(await suggestion(active.session)).toEqual([
		{ title: "Miso glazed salmon", status: "proposed" },
	])
})

test("a hanging Undo is bounded and rebuilds the seed", async () => {
	let active = await world()
	await active.replace()
	const hanging: PlanningSession = {
		query: active.session.query,
		mutation: () => new Promise(() => {}),
	}
	await expect(
		cleanupPlanningTurn(hanging, {
			message: MESSAGE,
			date: DATE,
			timeoutMs: 10,
			recover: async () => {
				active = await world()
				return active.session
			},
		}),
	).rejects.toThrow()
	expect(await suggestion(active.session)).toEqual([
		{ title: "Miso glazed salmon", status: "proposed" },
	])
})

test("failed recovery blocks the lane and retains both cleanup and recovery errors", async () => {
	const active = await world()
	const queryError = new Error("query failed")
	const recoveryError = new Error("rebuild failed")
	active.fake.failQuery("agent/chat:listMessages", queryError)
	let lane = "ready"
	const failure = await cleanupPlanningTurn(active.session, {
		message: MESSAGE,
		date: DATE,
		timeoutMs: 10,
		recover: async () => {
			throw recoveryError
		},
		invalidate: () => {
			lane = "blocked"
		},
	}).catch((error) => error)
	expect(lane).toBe("blocked")
	expect(failure).toBeInstanceOf(AggregateError)
	expect(failure.errors).toContain(queryError)
	expect(failure.errors).toContain(recoveryError)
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
