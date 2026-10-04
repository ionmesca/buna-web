// Plan actions against the local backend: add a quick meal to an empty evening far ahead, cook it,
// save feedback (refused before the cook), add a second dish, remove that dish, Undo, remove the
// only dish (which takes the meal, guarded by its revision), Undo, again beside a dated reserve
// (by id, the reserve stays), Undo, then remove the meal. The real answers must match what the
// fake promises: run ids for Undo, the cooked-first refusal, expectAbsent on a taken evening, the
// one-dish rewrite, and a clear refused on a stale revision computed the web's way. Leaves the
// plan as it found it.
import { afterAll, beforeAll, describe, expect, test } from "vitest"
import { api } from "@/backend"
import { calendarSlotRevision } from "@/backend/schemas/calendar-revision"
import { upcomingCalendarSchema } from "@/backend/schemas/plan"
import { addDays, dayOf } from "@/domains/plan/days"
import { rowsFromSlot } from "@/domains/plan/rows"
import { type ContractApp, contractApp, contractSkipReason } from "./_harness"

const skip = await contractSkipReason()
if (skip) console.info(`plan contract skipped: ${skip}`)

describe.skipIf(skip !== null)("plan on the local backend", () => {
	let app: ContractApp
	const suffix = Date.now().toString(36)
	// Far ahead and a snack, so the seeded plan and other packages' specs never meet it.
	const date = addDays(dayOf(Date.now()), 150 + (Date.now() % 20))
	beforeAll(async () => {
		app = await contractApp()
	})
	afterAll(() => app?.close())

	const evening = async () => {
		const raw = await app.client.query(api.mealSlots.listUpcomingCalendar, { from: date, to: date })
		return upcomingCalendarSchema
			.parse(raw)
			.slots.flatMap(rowsFromSlot)
			.filter((r) => r.mealType === "snack")
	}
	const run = (name: string, input: Record<string, unknown>) =>
		app.runner.run(name, input, { source: "test" })
	const revision = async (slotId: string) => {
		const raw = await app.client.query(api.mealSlots.listUpcomingCalendar, { from: date, to: date })
		const slot = (raw.slots as Array<Record<string, unknown>>).find((s) => s._id === slotId)
		if (!slot) throw new Error("the meal is not on the plan")
		return calendarSlotRevision(slot)
	}

	test("add, cook, feedback, a second dish, remove it, Undo, remove the meal", async () => {
		expect(await evening()).toEqual([])
		const title = `Contract snack ${suffix}`
		const added = await run("replace_slot", { slot: { date, mealType: "snack", title } })
		expect(added).toMatchObject({ ok: true })
		const [meal] = await evening()
		expect(meal).toMatchObject({ title, status: "planned", dishCount: 1 })
		if (!meal) throw new Error("the meal did not land")

		expect(
			await run("replace_slot", {
				slot: { date, mealType: "snack", title: "x" },
				expectAbsent: true,
			}),
		).toMatchObject({ ok: false })

		expect(await run("save_cook_feedback", { slotId: meal.slotId, sentiment: "up" })).toMatchObject(
			{ ok: false },
		)
		const cooked = await run("set_slot_status", {
			slotIds: [meal.slotId],
			action: "cook",
			dishId: meal.dishId,
		})
		expect(cooked).toMatchObject({ ok: true })
		expect(
			await run("save_cook_feedback", {
				slotId: meal.slotId,
				sentiment: "up",
				note: "Contract note",
				dishId: meal.dishId,
			}),
		).toMatchObject({ ok: true })
		expect((await evening())[0]?.status).toBe("cooked")
		if (!cooked.ok || !cooked.runId) throw new Error("cook returned no run id")
		expect(await run("undo_run", { runId: cooked.runId })).toMatchObject({ ok: true })
		expect((await evening())[0]?.status).toBe("planned")

		expect(
			await run("replace_slot", { slot: { date, mealType: "snack", title: `Second ${suffix}` } }),
		).toMatchObject({ ok: true })
		const both = await evening()
		expect(both.map((r) => r.dishCount)).toEqual([2, 2])
		const second = both[1]
		if (!second?.dishId) throw new Error("the second dish has no id")
		const removedDish = await run("remove_slot", {
			slotId: second.slotId,
			dishId: second.dishId,
			date,
		})
		expect(removedDish).toMatchObject({ ok: true })
		expect((await evening()).map((r) => r.title)).toEqual([title])
		if (!removedDish.ok || !removedDish.runId) throw new Error("no run id")
		await run("undo_run", { runId: removedDish.runId })
		expect((await evening()).length).toBe(2)

		// A revision taken while the meal had two dishes no longer holds once one is gone.
		const stale = await revision(meal.slotId)
		await run("remove_slot", { slotId: second.slotId, dishId: second.dishId, date })
		const refused = await app.client.mutation(api.mealSlots.clearCalendarRange, {
			from: date,
			to: date,
			mealTypes: ["snack"],
			calendarPreconditions: [{ date, mealType: "snack", expectedRevision: stale }],
		})
		expect(refused).toMatchObject({ success: false, removed: 0 })
		expect((await evening()).map((r) => r.title)).toEqual([title])

		// The only dish takes its meal, at the revision the web computes; Undo brings it back.
		const only = await run("remove_slot", { slotId: meal.slotId, dishId: meal.dishId, date })
		expect(only).toMatchObject({ ok: true, summary: "Removed from plan" })
		expect(await evening()).toEqual([])
		if (!only.ok || !only.runId) throw new Error("no run id")
		await run("undo_run", { runId: only.runId })
		expect((await evening()).map((r) => r.title)).toEqual([title])

		// A dated reserve filed at the same snack shares its address, so the meal goes by id alone.
		const bench = await app.client.mutation(api.mealSlots.upsertCalendarSlots, {
			slots: [{ role: "reserve", date, mealType: "snack", title: `Bench ${suffix}` }],
		})
		const benchId = (bench.slotIds as Array<{ slotId?: string }>)[0]?.slotId
		if (!benchId) throw new Error("the reserve did not land")
		const besideBench = await run("remove_slot", { slotId: meal.slotId, dishId: meal.dishId, date })
		expect(besideBench).toMatchObject({ ok: true, summary: "Removed from plan" })
		expect(await evening()).toEqual([])
		const left = await app.client.query(api.mealSlots.listUpcomingCalendar, {
			from: date,
			to: date,
		})
		expect((left.slots as Array<{ _id: string }>).map((s) => s._id)).toEqual([benchId])
		await app.client.mutation(api.mealSlots.deleteSlot, { slotId: benchId as never })
		if (!besideBench.ok || !besideBench.runId) throw new Error("no run id")
		await run("undo_run", { runId: besideBench.runId })
		expect((await evening()).map((r) => r.title)).toEqual([title])

		const gone = await run("remove_slot", { slotId: meal.slotId, date })
		expect(gone).toMatchObject({ ok: true })
		expect(await evening()).toEqual([])
	})
})
