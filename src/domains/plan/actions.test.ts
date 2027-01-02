// Plan's actions end to end on the fake backend, through the runner and the calendar read the
// screen watches: decisions show at once and take themselves back when refused, one dish of a
// dinner is decided alone, feedback lands only after the cook, a swap follows the alternative,
// adding a meal claims an empty place or joins a taken one, Remove deletes and Undo restores.
import { expect, test } from "vitest"
import { createRegistry, createRunner, undoRun } from "@/actions"
import { api } from "@/backend"
import { createFakeBackend, type FakeContext, fakeDomainError, fakeHandlers } from "@/backend/fake"
import { upcomingCalendarSchema } from "@/backend/schemas/plan"
import { createScreenContext } from "@/context/screen-context"
import { addDays, dayOf } from "@/lib/days"
import { seedHousehold } from "../../../fixtures/household"
import { seedPlan } from "../../../fixtures/household/plan"
import { addMealAddress } from "./handlers/open-add-meal"
import { planActions } from "./index"
import { rowsFromSlot } from "./rows"

const TODAY = dayOf(Date.now())
const UPCOMING = "mealSlots:listUpcomingCalendar"
const upcoming = fakeHandlers[UPCOMING] as (
	ctx: FakeContext,
	args: { from: string; to: string },
) => unknown

function setup(handlers: typeof fakeHandlers = {}) {
	const fake = createFakeBackend({ handlers: { ...fakeHandlers, ...handlers } })
	const plan = seedPlan(fake.db, seedHousehold(fake.db), TODAY)
	const navigations: string[] = []
	const runner = createRunner({
		registry: createRegistry([...planActions, undoRun]),
		client: fake.client,
		screen: createScreenContext(),
		navigate: (to) => navigations.push(to),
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
	const row = (slotId: string, dishOrder = 0) =>
		rows().find((r) => r.slotId === slotId && r.dishOrder === dishOrder)
	const run = (name: string, input: Record<string, unknown>) =>
		runner.run(name, input, { source: "pointer" })
	return { fake, plan, run, runner, rows, row, navigations }
}

test("skipping shows at once, before the backend answers, and stays once it lands", async () => {
	const { fake, plan, run, row } = setup()
	await fake.settle()
	const slot = plan.slots.todayDinner
	const release = fake.hold()
	const pending = run("set_slot_status", { slotIds: [slot], action: "skip" })
	await expect.poll(() => row(slot)?.status).toBe("skipped")
	expect(fake.db.get(slot)?.status).toBe("accepted")
	release()
	expect(await pending).toMatchObject({ ok: true, summary: "Skipped" })
	await fake.settle()
	expect(row(slot)?.status).toBe("skipped")
})

test("a refused decision is taken back on screen and reported", async () => {
	const { fake, plan, run, row } = setup()
	await fake.settle()
	const slot = plan.slots.tomorrowDinner
	const release = fake.hold()
	fake.failNext(
		"mealSlots:setSlotStatus",
		fakeDomainError("safety_review_stale", "Check it again."),
	)
	const pending = run("set_slot_status", { slotIds: [slot], action: "accept" })
	await expect.poll(() => row(slot)?.status).toBe("planned")
	release()
	expect(await pending).toMatchObject({
		ok: false,
		outcome: "rejected",
		message: "Check it again.",
	})
	await fake.settle()
	expect(row(slot)?.status).toBe("suggested")
})

test("cooking one dish of a dinner leaves the other dish as it was, and Undo reverses it", async () => {
	const { fake, plan, run, row } = setup()
	await fake.settle()
	const slot = plan.slots.twoDishDinner
	const tacos = row(slot, 0)
	const cooked = await run("set_slot_status", {
		slotIds: [slot],
		action: "cook",
		dishId: tacos?.dishId,
	})
	expect(cooked).toMatchObject({ ok: true, summary: "Marked as cooked" })
	await fake.settle()
	expect([row(slot, 0)?.status, row(slot, 1)?.status]).toEqual(["cooked", "planned"])
	if (!cooked.ok || !cooked.runId) throw new Error("no run id")
	expect(await run("undo_run", { runId: cooked.runId })).toMatchObject({ ok: true })
	await fake.settle()
	expect(row(slot, 0)?.status).toBe("planned")
})

test("a cook moves the recipe's count once per operation, as the backend's cook log does", async () => {
	const { fake, plan, runner } = setup()
	const slot = plan.slots.todayDinner
	const soup = () => fake.db.get(plan.recipes.soup)?.timesMade
	expect(soup()).toBe(4)
	const input = { slotIds: [slot], action: "cook" }
	await runner.run("set_slot_status", input, { source: "pointer", operationId: "op-1" })
	await runner.run("set_slot_status", input, { source: "pointer", operationId: "op-1" })
	expect(soup()).toBe(5)
	await runner.run("set_slot_status", { slotIds: [slot], action: "uncook" }, { source: "pointer" })
	expect(soup()).toBe(4)
})

test("feedback before the dish is cooked is refused; queued right after the cook it lands", async () => {
	const { fake, plan, run } = setup()
	const slot = plan.slots.todayDinner
	expect(await run("save_cook_feedback", { slotId: slot, sentiment: "up" })).toMatchObject({
		ok: false,
		code: "meal_not_cooked",
	})
	const release = fake.hold()
	const cook = run("set_slot_status", { slotIds: [slot], action: "cook" })
	const feedback = run("save_cook_feedback", {
		slotId: slot,
		sentiment: "down",
		note: " Too salty ",
	})
	release()
	expect(await cook).toMatchObject({ ok: true })
	expect(await feedback).toMatchObject({ ok: true, summary: "Saved" })
	const dishes = fake.db.get(slot)?.dishes as Array<{ feedback?: unknown }>
	expect(dishes[0]?.feedback).toEqual({ sentiment: "down", note: "Too salty" })
})

test("a swap shows the chosen alternative and keeps the backend's position", async () => {
	const { fake, plan, run, row } = setup()
	await fake.settle()
	const slot = plan.slots.tomorrowDinner
	const option = row(slot)?.alternatives.find((a) => a.title === "Pesto pasta salad")
	expect(option?.index).toBe(1)
	const result = await run("swap_slot_alternative", {
		slotId: slot,
		alternativeIndex: option?.index,
	})
	expect(result).toMatchObject({ ok: true, summary: "Updated shopping list" })
	await fake.settle()
	expect(row(slot)).toMatchObject({ title: "Pesto pasta salad", status: "planned" })
})

test("adding a meal to an empty evening creates it; Undo takes it away", async () => {
	const { fake, plan, run, rows } = setup()
	const date = addDays(TODAY, 5)
	const added = await run("replace_slot", {
		slot: { date, mealType: "dinner", recipeId: plan.recipes.ragu },
	})
	expect(added).toMatchObject({ ok: true })
	expect(added.ok && added.summary).toMatch(/^Added to .+ · Dinner$/)
	await fake.settle()
	expect(
		rows()
			.filter((r) => r.date === date)
			.map((r) => [r.title, r.status]),
	).toEqual([["Beef ragu with pappardelle", "planned"]])
	if (!added.ok || !added.runId) throw new Error("no run id")
	await run("undo_run", { runId: added.runId })
	await fake.settle()
	expect(rows().filter((r) => r.date === date)).toEqual([])
})

test("an evening asked for takes a dinner in the place of a skipped one, and Undo brings that back", async () => {
	const { fake, plan, run, rows } = setup()
	const date = TODAY
	const tonight = () =>
		rows()
			.filter((r) => r.date === date && r.mealType === "dinner")
			.map((r) => [r.title, r.status])
	const ask = {
		slot: { date, mealType: "dinner", recipeId: plan.recipes.ragu },
		expectAbsent: true,
	}
	await fake.settle()
	// Somebody planned one meanwhile: theirs stays the only one.
	expect(await run("replace_slot", ask)).toMatchObject({ ok: false, code: "version_conflict" })
	expect(tonight()).toEqual([["Lentil and squash soup", "planned"]])
	await run("set_slot_status", { slotIds: [plan.slots.todayDinner], action: "skip" })
	const added = await run("replace_slot", ask)
	await fake.settle()
	expect(tonight()).toEqual([["Beef ragu with pappardelle", "planned"]])
	if (!added.ok || !added.runId) throw new Error("no run id")
	await run("undo_run", { runId: added.runId })
	await fake.settle()
	expect(tonight()).toEqual([["Lentil and squash soup", "skipped"]])
})

test("adding to an evening that has food adds a dish and keeps the one there", async () => {
	const { fake, plan, run, rows } = setup()
	const date = addDays(TODAY, 1)
	expect(
		await run("replace_slot", { slot: { date, mealType: "dinner", title: "Garlic bread" } }),
	).toMatchObject({ ok: true })
	await fake.settle()
	const evening = rows().filter((r) => r.slotId === plan.slots.tomorrowDinner)
	expect(evening.map((r) => [r.title, r.dishCount])).toEqual([
		["Miso glazed salmon", 2],
		["Garlic bread", 2],
	])
})

test("removing a meal hides it, removing one dish keeps the rest, and cooked meals stay", async () => {
	const { fake, plan, run, rows, row } = setup()
	await fake.settle()
	// As the menu sends it: the meal's only dish, by id.
	const gone = await run("remove_slot", {
		slotId: plan.slots.suggestedAhead,
		dishId: row(plan.slots.suggestedAhead)?.dishId,
		date: addDays(TODAY, 4),
	})
	expect(gone).toMatchObject({ ok: true, summary: "Removed from plan" })
	const rice = row(plan.slots.twoDishDinner, 1)
	expect(
		// The Read page knows only the slot and the dish, not the day.
		await run("remove_slot", { slotId: plan.slots.twoDishDinner, dishId: rice?.dishId }),
	).toMatchObject({ ok: true, summary: "Removed from plan" })
	await fake.settle()
	expect(rows().some((r) => r.slotId === plan.slots.suggestedAhead)).toBe(false)
	expect(
		rows()
			.filter((r) => r.slotId === plan.slots.twoDishDinner)
			.map((r) => r.title),
	).toEqual(["Fish tacos"])
	// The same removal again (a stale menu, a retry) leaves the surviving dish alone.
	expect(
		await run("remove_slot", { slotId: plan.slots.twoDishDinner, dishId: rice?.dishId }),
	).toMatchObject({ ok: false, code: "not_found" })
	await fake.settle()
	expect(rows().some((r) => r.slotId === plan.slots.twoDishDinner)).toBe(true)
	expect(
		await run("remove_slot", { slotId: plan.slots.todayBreakfast, date: TODAY }),
	).toMatchObject({ ok: false, code: "cooked_protected" })
	if (!gone.ok || !gone.runId) throw new Error("no run id")
	await run("undo_run", { runId: gone.runId })
	await fake.settle()
	expect(rows().some((r) => r.slotId === plan.slots.suggestedAhead)).toBe(true)
})

/** setup() with a write by someone else that lands right after the remove's read of one day. */
function setupWithLateWrite() {
	const late: { write?: (ctx: FakeContext) => void } = {}
	const app = setup({
		[UPCOMING]: (ctx: FakeContext, args: { from: string; to: string }) => {
			const read = upcoming(ctx, args)
			if (args.from === args.to) late.write?.(ctx)
			late.write = undefined
			return read
		},
	})
	return { ...app, late }
}

/** A dated reserve (the bench) at a day's meal: the Plan's rows leave it out. */
const benchAt = (date: string, recipeId: string, mealType = "dinner") => ({
	role: "reserve",
	date,
	mealType,
	status: "proposed",
	recipeId,
	dishes: [{ dishId: "bench", recipeId }],
	alternatives: [],
})
const dishesIn = (ctx: FakeContext, slotId: string) =>
	(ctx.db.get(slotId)?.dishes as unknown[] | undefined) ?? []

test("removing a meal's only dish keeps a dish another member added after it was read", async () => {
	const { fake, plan, run, rows, row, late } = setupWithLateWrite()
	await fake.settle()
	const slotId = plan.slots.suggestedAhead
	const pasta = row(slotId)
	if (!pasta?.dishId) throw new Error("the seeded meal has no dish id")
	late.write = (ctx) => {
		const dishes = [...dishesIn(ctx, slotId), { dishId: "sam", recipeId: plan.recipes.tofu }]
		ctx.db.patch(slotId, { dishes, recipeId: undefined, updatedAt: ctx.now() + 1 })
	}
	// The meal-wide removal is refused as stale; read again, it is one dish of two.
	const removed = await run("remove_slot", { slotId, dishId: pasta.dishId, date: pasta.date })
	expect(removed).toMatchObject({ ok: true, summary: "Removed from plan" })
	await fake.settle()
	expect(
		rows()
			.filter((r) => r.slotId === slotId)
			.map((r) => r.title),
	).toEqual(["Crispy tofu bowl"])
})

test("beside a dated reserve, removing a meal's only dish changes nothing, even as a dish lands", async () => {
	const { fake, plan, run, row, late } = setupWithLateWrite()
	await fake.settle()
	const slotId = plan.slots.suggestedAhead
	const pasta = row(slotId)
	if (!pasta?.dishId) throw new Error("the seeded meal has no dish id")
	// The bench is off the Plan's rows, but the backend files a dated one under the same evening.
	const reserve = fake.db.insert("mealSlots", benchAt(pasta.date, plan.recipes.lamb))
	late.write = (ctx) => {
		const dishes = [...dishesIn(ctx, slotId), { dishId: "sam", recipeId: plan.recipes.tofu }]
		ctx.db.patch(slotId, { dishes, recipeId: undefined, updatedAt: ctx.now() + 1 })
	}
	expect(
		await run("remove_slot", { slotId, dishId: pasta.dishId, date: pasta.date }),
	).toMatchObject({ ok: false, code: "not_addressable" })
	// Nothing was written: the meal holds both dishes and the reserve is still filed.
	expect(fake.db.get(slotId)?.deletedAt).toBeUndefined()
	expect(fake.db.get(slotId)?.dishes).toHaveLength(2)
	expect(fake.db.get(reserve)?.deletedAt).toBeUndefined()
})

test("a dated reserve filed during the removal goes with the meal, is named, and Undo brings both", async () => {
	const { fake, plan, run, row, late } = setupWithLateWrite()
	await fake.settle()
	const slotId = plan.slots.suggestedAhead
	const pasta = row(slotId)
	if (!pasta?.dishId) throw new Error("the seeded meal has no dish id")
	let reserve = ""
	late.write = (ctx) => {
		reserve = ctx.db.insert("mealSlots", benchAt(pasta.date, plan.recipes.lamb))
	}
	const gone = await run("remove_slot", { slotId, dishId: pasta.dishId, date: pasta.date })
	expect(gone).toMatchObject({
		ok: true,
		summary: "Removed from plan, along with a saved meal for the same time",
	})
	expect(fake.db.get(reserve)?.deletedAt).toBeDefined()
	if (!gone.ok || !gone.runId) throw new Error("no run id")
	await run("undo_run", { runId: gone.runId })
	await fake.settle()
	expect(row(slotId)?.title).toBe("Pesto pasta salad")
	expect(fake.db.get(reserve)?.deletedAt).toBeUndefined()
})

test("a cooked meal's dish is refused before anything is cleared, so a reserve filed then stays", async () => {
	const { fake, plan, run, row, late } = setupWithLateWrite()
	await fake.settle()
	const slotId = plan.slots.todayBreakfast
	const yoghurt = row(slotId)
	if (!yoghurt?.dishId) throw new Error("the seeded meal has no dish id")
	let reserve = ""
	late.write = (ctx) => {
		reserve = ctx.db.insert("mealSlots", benchAt(TODAY, plan.recipes.lamb, "breakfast"))
	}
	expect(await run("remove_slot", { slotId, dishId: yoghurt.dishId, date: TODAY })).toMatchObject({
		ok: false,
		code: "cooked_protected",
	})
	expect(fake.db.get(slotId)?.deletedAt).toBeUndefined()
	expect(fake.db.get(reserve)?.deletedAt).toBeUndefined()
})

test("the + tile opens the add-meal sheet over the Plan, preset when asked, a recipe chosen when given", async () => {
	const { run, navigations } = setup()
	await run("open_add_meal", {})
	await run("open_add_meal", { date: "2026-10-07", mealType: "lunch" })
	// From a recipe's Read page: the what is chosen, the sheet asks only when.
	await run("open_add_meal", { recipeId: "recipes_9" })
	await run("open_add_meal", { recipeId: "recipes_9", date: "2026-10-07", mealType: "lunch" })
	expect(navigations).toEqual([
		"/plan?sheet=add-meal",
		"/plan?sheet=add-meal&date=2026-10-07&slot=lunch",
		"/plan?sheet=add-meal&recipe=recipes_9",
		"/plan?sheet=add-meal&date=2026-10-07&slot=lunch&recipe=recipes_9",
	])
})

test("opened on the Plan, the add-meal sheet keeps the Plan as it is: the Read pane, its servings, the view", () => {
	// The meal's sheet gives way to the add-meal sheet: one sheet at a time.
	const plan = {
		pathname: "/plan",
		search: "?view=grid&read=s1%3Ad1&servings=2&date=2026-10-01&meal=s2",
	}
	expect(addMealAddress({ mealType: "lunch" }, plan)).toBe(
		"/plan?view=grid&read=s1%3Ad1&servings=2&sheet=add-meal&slot=lunch",
	)
	// From any other room it opens a fresh Plan.
	expect(
		addMealAddress({ recipeId: "recipes_9" }, { pathname: "/library", search: "?q=soup" }),
	).toBe("/plan?sheet=add-meal&recipe=recipes_9")
})

const PEANUT = [{ person: "Mia", allergy: "peanut", ingredient: "2 tbsp Peanut butter" }]

/** The two dishes of a dinner, the second clashing with an allergy. */
async function clashing() {
	const world = setup()
	const slotId = world.plan.slots.twoDishDinner
	const dishes = world.fake.db.get(slotId)?.dishes as object[]
	world.fake.db.patch(slotId, {
		dishes: dishes.map((dish, i) => (i === 1 ? { ...dish, allergyClashes: PEANUT } : dish)),
	})
	await world.fake.settle()
	const rice = () => world.row(slotId, 1)
	const accept = (over: Record<string, unknown> = {}) =>
		world.run("accept_allergy_clash", {
			slotId,
			dishId: rice()?.dishId,
			clashes: PEANUT,
			expectedVersion: rice()?.version,
			...over,
		})
	return { ...world, slotId, rice, accept }
}

test("a dish that a person calls fine stops warning at once, and Undo warns again", async () => {
	const { fake, slotId, rice, row, run, accept } = await clashing()
	expect([row(slotId, 0)?.clashes, rice()?.clashes]).toEqual([undefined, PEANUT])
	const release = fake.hold()
	const pending = accept()
	await expect.poll(() => rice()?.clashes).toBeUndefined()
	release()
	const fine = await pending
	expect(fine).toMatchObject({ ok: true, summary: "Marked as fine" })
	await fake.settle()
	expect(rice()).toMatchObject({ status: "planned", title: "Mexican red rice" })
	expect(rice()?.clashes).toBeUndefined()
	if (!fine.ok || !fine.runId) throw new Error("no run id")
	expect(await run("undo_run", { runId: fine.runId })).toMatchObject({ ok: true })
	await fake.settle()
	expect(rice()?.clashes).toEqual(PEANUT)
})

test("a yes for a dish that has changed since is refused, and the warning stays", async () => {
	const { fake, rice, accept } = await clashing()
	expect(await accept({ expectedVersion: 1 })).toMatchObject({
		ok: false,
		code: "version_conflict",
	})
	await fake.settle()
	expect(rice()?.clashes).toEqual(PEANUT)
})

test("an agent is never offered to call an allergy fine", () => {
	expect(planActions.find((def) => def.name === "accept_allergy_clash")?.agent).toBe(false)
})
