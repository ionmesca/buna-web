// Onboarding through its interface on the fake backend: the table and its Keep off picks land as
// servings, people notes and safety lines; the first plan's cards come from the household's recipes
// or the catalog and keep out every pick; Plan my meals adds the kept ones in order, reports the
// one that fails, and never plans a card twice; Skip leaves an answer so the gate lets go.
import { describe, expect, test } from "vitest"
import { createRegistry, createRunner, undoRun } from "@/actions"
import { api } from "@/backend"
import { createFakeBackend, type FakeHandlers, fakeDomainError, fakeHandlers } from "@/backend/fake"
import { createScreenContext } from "@/context/screen-context"
import {
	enableWebSearch,
	PEANUT_NOODLES,
	SAFE_DISHES,
	SQUID_STEW,
	seedCatalog,
	seedFirstSession,
	seedHouseholdRecipes,
} from "../../../fixtures/household/onboarding"
import { onboardingTestHandlers } from "../../../fixtures/household/onboarding-fakes"
import { firstPlanTurnSpec, onboardingStateSpec } from "./data"
import { onboardingActions } from "./index"

function setup(handlers: FakeHandlers = onboardingTestHandlers) {
	const fake = createFakeBackend({ handlers })
	const household = seedFirstSession(fake.db)
	const runner = createRunner({
		registry: createRegistry([...onboardingActions, undoRun]),
		client: fake.client,
		screen: createScreenContext(),
	})
	const run = (name: string, input: unknown) => runner.run(name, input, { source: "test" })
	const docs = async () => {
		const raw = (await fake.client.query(api.context.docs.read_context, {})) as {
			docs: Array<{ kind: string; content: string }>
		}
		return Object.fromEntries(raw.docs.map((doc) => [doc.kind, doc.content]))
	}
	const read = async <T>(spec: { ref: never; args: never; parse: (raw: unknown) => T }) =>
		spec.parse(await fake.client.query(spec.ref, spec.args))
	return { fake, household, run, docs, read }
}

const TABLE = {
	people: [{ name: "Ana" }, { name: "Chris", note: "Late on Thursdays" }, { name: "Mia" }],
	keepOff: [
		{ item: "Peanuts", who: "Mia" },
		{ item: "Molluscs", who: "Everyone" },
	],
}

describe("set_up_household", () => {
	test("headcount, people and Keep off land as servings, people notes and safety lines", async () => {
		const { fake, household, run, docs } = setup()
		expect(await run("set_up_household", TABLE)).toMatchObject({ ok: true })
		expect(fake.db.get(household.householdId)?.defaultServings).toBe(3)
		expect(await docs()).toMatchObject({
			people: "## Ana\n\n## Chris\nLate on Thursdays\n\n## Mia",
			safety: "- Mia: no peanuts\n- Household: no molluscs",
		})
	})

	test("the registered fakes alone carry it, as the demo build runs it (Looks right)", async () => {
		const { fake, run, docs } = setup(fakeHandlers)
		expect(await run("set_up_household", TABLE)).toMatchObject({ ok: true })
		expect((await docs()).safety).toBe("- Mia: no peanuts\n- Household: no molluscs")
		// The next step counts the household's recipes for the first plan; archived ones don't count.
		const [archived] = seedHouseholdRecipes(fake.db, SAFE_DISHES)
		fake.db.patch(String(archived), { deletedAt: 1 })
		expect(await fake.client.query(api.recipes.count, {})).toBe(SAFE_DISHES.length - 1)
	})

	test("running it again adds nothing; a new pick adds one line", async () => {
		const { run, docs } = setup()
		await run("set_up_household", TABLE)
		const first = await docs()
		await run("set_up_household", TABLE)
		expect(await docs()).toEqual(first)
		await run("set_up_household", {
			...TABLE,
			keepOff: [...TABLE.keepOff, { item: "Coriander", who: "Everyone" }],
		})
		expect((await docs()).safety).toBe(
			"- Mia: no peanuts\n- Household: no molluscs\n- Household: no coriander",
		)
	})

	test("a pick for someone not at the table is refused before anything is sent", async () => {
		const { run, docs } = setup()
		const result = await run("set_up_household", {
			people: [{ name: "Ana" }],
			keepOff: [{ item: "Milk", who: "Zed" }],
		})
		expect(result).toMatchObject({ ok: false, code: "invalid_input", outcome: "not_sent" })
		expect((await docs()).safety).toBe("")
	})
})

describe("suggest_first_meals", () => {
	test("an empty instance offers no cards", async () => {
		const { run } = setup()
		const result = await run("suggest_first_meals", { headcount: 3 })
		expect(result).toMatchObject({ ok: true, data: { cards: [] } })
	})

	test("the household's recipes come first, one dinner a day from the given date", async () => {
		const { fake, run } = setup()
		seedHouseholdRecipes(fake.db, SAFE_DISHES)
		const result = await run("suggest_first_meals", { headcount: 2, fromDate: "2026-10-04" })
		if (!result.ok) throw new Error(result.message)
		const cards = (result.data as { cards: Array<{ title: string; date: string }> }).cards
		expect(cards.map((card) => [card.date, card.title])).toEqual([
			["2026-10-04", "Baked potatoes"],
			["2026-10-05", "Chickpea curry"],
			["2026-10-06", "Vegetable rice"],
		])
	})

	test("catalog dinners holding a kept-off food are never offered, by enum or by word", async () => {
		const { fake, run } = setup()
		seedCatalog(fake.db, [PEANUT_NOODLES, SQUID_STEW, ...SAFE_DISHES])
		const result = await run("suggest_first_meals", {
			headcount: 3,
			keepOff: TABLE.keepOff,
			days: 4,
		})
		if (!result.ok) throw new Error(result.message)
		const titles = (result.data as { cards: Array<{ title: string }> }).cards.map((c) => c.title)
		expect(titles).toHaveLength(3)
		expect(titles).not.toContain(PEANUT_NOODLES.title)
		expect(titles).not.toContain(SQUID_STEW.title)
	})

	test("the newest suggestion is read back from Chat, so a reload shows the same cards", async () => {
		const { fake, run, read } = setup()
		seedHouseholdRecipes(fake.db, SAFE_DISHES)
		await run("suggest_first_meals", { headcount: 1, days: 1 })
		const second = await run("suggest_first_meals", { headcount: 1, days: 2 })
		const turn = await read(firstPlanTurnSpec() as never)
		if (!second.ok) throw new Error(second.message)
		expect(turn).toMatchObject({ runId: (second.data as { runId: string }).runId })
		expect((turn as { cards: unknown[] }).cards).toHaveLength(2)
	})
})

describe("plan_my_meals", () => {
	async function withCards() {
		const kit = setup()
		seedHouseholdRecipes(kit.fake.db, SAFE_DISHES)
		const result = await kit.run("suggest_first_meals", { headcount: 3, fromDate: "2026-10-04" })
		if (!result.ok) throw new Error(result.message)
		const ids = (result.data as { cards: Array<{ id: string }> }).cards.map((card) => card.id)
		return { ...kit, ids }
	}

	test("the kept cards become planned dinners, and their groceries reach Shopping", async () => {
		const { fake, run, ids, read } = await withCards()
		const result = await run("plan_my_meals", { recommendationIds: ids.slice(0, 2) })
		expect(result).toMatchObject({ ok: true, summary: "Planned 2 meals" })
		const slots = fake.db.all("mealSlots").map((slot) => [slot.date, slot.title, slot.status])
		expect(slots).toEqual([
			["2026-10-04", "Baked potatoes", "accepted"],
			["2026-10-05", "Chickpea curry", "accepted"],
		])
		const list = (await fake.client.query(api.shoppingLists.getActiveListByHousehold, {})) as {
			items: Array<{ name: string }>
		}
		expect(list.items.map((item) => item.name)).toContain("4 potatoes")
		const turn = (await read(firstPlanTurnSpec() as never)) as { cards: Array<{ state: string }> }
		expect(turn.cards.map((card) => card.state)).toEqual(["accepted", "accepted", "recommended"])
	})

	test("one that fails is reported and the rest still land; Retry plans it once", async () => {
		const { fake, run, ids } = await withCards()
		fake.failNext("agent/proposals:acceptRecommendation", fakeDomainError("busy", "Try again."))
		const first = await run("plan_my_meals", { recommendationIds: ids })
		expect(first).toMatchObject({
			ok: true,
			summary: "Planned 2 of 3 meals",
			data: { failed: [{ id: ids[0], code: "busy" }] },
		})
		const retry = await run("plan_my_meals", { recommendationIds: ids })
		expect(retry).toMatchObject({ ok: true, summary: "Planned 3 meals" })
		expect(fake.db.all("mealSlots")).toHaveLength(3)
	})

	test("a lost answer is retried under the same intent and still plans the meal once", async () => {
		const { fake, run, ids } = await withCards()
		fake.dropNextAnswer("agent/proposals:acceptRecommendation")
		const result = await run("plan_my_meals", { recommendationIds: ids.slice(0, 1) })
		expect(result).toMatchObject({ ok: true, summary: "Planned 1 meal" })
		expect(fake.db.all("mealSlots")).toHaveLength(1)
	})

	test("every planned meal can be undone: one carries its Undo, several name each run", async () => {
		const { fake, run, ids } = await withCards()
		const one = await run("plan_my_meals", { recommendationIds: ids.slice(0, 1) })
		const rest = await run("plan_my_meals", { recommendationIds: ids.slice(1) })
		if (!one.ok || !rest.ok) throw new Error("not planned")
		expect(one.runId).toEqual(expect.any(String))
		// undo_run takes one run, so a single Undo cannot honestly cover two meals.
		expect(rest.runId).toBeUndefined()
		const runs = (rest.data as { runIds: string[] }).runIds
		expect(runs).toHaveLength(2)
		for (const runId of [one.runId as string, ...runs])
			expect(await run("undo_run", { runId })).toMatchObject({ ok: true })
		expect(fake.db.all("mealSlots").filter((slot) => slot.deletedAt === undefined)).toEqual([])
	})

	test("when none can be added, nothing is claimed", async () => {
		const { run } = await withCards()
		const result = await run("plan_my_meals", { recommendationIds: ["agentRecommendations_404"] })
		expect(result).toMatchObject({ ok: false, code: "recommendation_not_found" })
	})
})

describe("skip_onboarding", () => {
	test("leaves an answer, so the first session is over, and plans nothing", async () => {
		const { fake, run, read } = setup()
		seedCatalog(fake.db, SAFE_DISHES)
		enableWebSearch(fake.db)
		expect(await read(onboardingStateSpec() as never)).toMatchObject({
			isFirstSession: true,
			quickSet: null,
		})
		expect(await run("skip_onboarding", {})).toMatchObject({ ok: true })
		expect(await read(onboardingStateSpec() as never)).toMatchObject({
			isFirstSession: false,
			quickSet: { skipped: true },
		})
		expect(fake.db.all("mealSlots")).toEqual([])
	})
})
