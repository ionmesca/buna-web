// Moving a meal end to end on the fake backend, through the runner and the calendar read the screen
// watches: to an empty place it moves, onto a meal the two swap (nothing is overwritten), a cooked
// meal stays put either way, a refusal the backend reports in its skipped list is said in plain
// words, and Undo puts the meals back.
import { expect, test } from "vitest"
import { createRegistry, createRunner, undoRun } from "@/actions"
import { api } from "@/backend"
import { createFakeBackend, type FakeContext, fakeHandlers } from "@/backend/fake"
import { upcomingCalendarSchema } from "@/backend/schemas/plan"
import { createScreenContext } from "@/context/screen-context"
import { addDays, dayOf, relativeDay } from "@/lib/days"
import { seedHousehold } from "../../../fixtures/household"
import { seedPlan } from "../../../fixtures/household/plan"
import { planActions } from "./index"
import { rowsFromSlot } from "./rows"

const TODAY = dayOf(Date.now())
const MOVE = "mealSlots:moveCalendarSlots"

function setup(handlers: typeof fakeHandlers = {}) {
	const fake = createFakeBackend({ handlers: { ...fakeHandlers, ...handlers } })
	const plan = seedPlan(fake.db, seedHousehold(fake.db), TODAY)
	const runner = createRunner({
		registry: createRegistry([...planActions, undoRun]),
		client: fake.client,
		screen: createScreenContext(),
		navigate: () => {},
	})
	const watch = fake.client.watchQuery(api.mealSlots.listUpcomingCalendar, {
		from: TODAY,
		to: addDays(TODAY, 7),
	})
	watch.onUpdate(() => {})
	const rows = () =>
		upcomingCalendarSchema
			.parse(watch.localQueryResult() ?? { slots: [] })
			.slots.flatMap(rowsFromSlot)
	const at = (offset: number, mealType = "dinner") =>
		rows()
			.filter((r) => r.date === addDays(TODAY, offset) && r.mealType === mealType)
			.map((r) => r.title)
	const move = (from: number, to: number, fromMealType = "dinner", toMealType = "dinner") =>
		runner.run(
			"move_calendar_slots",
			{
				moves: [
					{
						fromDate: addDays(TODAY, from),
						fromMealType,
						toDate: addDays(TODAY, to),
						toMealType,
					},
				],
			},
			{ source: "pointer" },
		)
	return { fake, plan, runner, rows, at, move }
}

test("a meal moves to an empty evening, keeps its status, and Undo brings it back", async () => {
	const { fake, plan, runner, rows, at, move } = setup()
	await fake.settle()
	const moved = await move(1, 5)
	expect(moved).toMatchObject({
		ok: true,
		summary: `Moved to ${relativeDay(addDays(TODAY, 5), TODAY)}`,
	})
	await fake.settle()
	expect(at(1)).toEqual([])
	expect(at(5)).toEqual(["Miso glazed salmon"])
	expect(rows().find((r) => r.slotId === plan.slots.tomorrowDinner)?.status).toBe("suggested")
	if (!moved.ok || !moved.runId) throw new Error("no run id")
	await runner.run("undo_run", { runId: moved.runId }, { source: "pointer" })
	await fake.settle()
	expect(at(1)).toEqual(["Miso glazed salmon"])
	expect(at(5)).toEqual([])
})

test("onto an evening that holds a meal, the two swap and neither is lost", async () => {
	const { fake, at, move } = setup()
	await fake.settle()
	const swapped = await move(1, 4)
	expect(swapped).toMatchObject({
		ok: true,
		summary: `Swapped tomorrow and ${relativeDay(addDays(TODAY, 4), TODAY)}`,
	})
	await fake.settle()
	expect(at(1)).toEqual(["Pesto pasta salad"])
	expect(at(4)).toEqual(["Miso glazed salmon"])
	expect(await move(0, 0, "dinner", "lunch")).toMatchObject({ ok: true, summary: "Moved to lunch" })
	await fake.settle()
	expect(at(0, "lunch")).toEqual(["Lentil and squash soup"])
	expect(at(0)).toEqual([])
})

test("a cooked meal stays where it is, and nothing lands on one", async () => {
	const { fake, at, move } = setup()
	await fake.settle()
	expect(await move(0, 3, "breakfast", "breakfast")).toMatchObject({
		ok: false,
		message: "Cooked meals stay where they are.",
	})
	expect(await move(0, 0, "dinner", "breakfast")).toMatchObject({
		ok: false,
		message: "Cooked meals stay where they are.",
	})
	await fake.settle()
	expect(at(0, "breakfast")).toEqual(["Yoghurt and berry bowls"])
	expect(at(0)).toEqual(["Lentil and squash soup"])
})

test("a move the backend skips for safety is said plainly, never as a success", async () => {
	const { fake, at, move } = setup({
		[MOVE]: (_ctx: FakeContext, args: { moves: Array<Record<string, string>> }) => ({
			success: false,
			moved: 0,
			movedSlots: [],
			skipped: args.moves.map((m) => ({ ...m, reason: "allergen_conflict" })),
			receipt: { outcome: "partial", operationId: "x", affected: [] },
		}),
	})
	await fake.settle()
	expect(await move(1, 5)).toMatchObject({
		ok: false,
		message: "Couldn't move that meal because of a safety conflict.",
	})
	await fake.settle()
	expect(at(1)).toEqual(["Miso glazed salmon"])
})
