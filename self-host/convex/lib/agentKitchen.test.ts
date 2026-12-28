// Setting up a new household with an agent: what is written down, what is asked, what is planned, and
// that one Undo takes it all back.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { agentActivityHandlers } from "./agentActivity"
import { app, call, freshBuna, ok, SHELF, stored } from "./agentBuna.testkit"

const setUp = (args: object = {}) => ok("set_up_kitchen", args)
const notes = async () => (await ok("orient")).notes ?? {}
const plan = async () =>
	(await ok("plan")).meals as Array<{ date: string; status: string; title: string }>
const undo = (runId: string) => app(agentActivityHandlers["changeLog:undoRunPublic"], { runId })
const activity = async () =>
	(
		await app<{ items: Array<{ runId: string; undo: string; summary: string }> }>(
			agentActivityHandlers["activityFeed:getHouseholdActivity"],
		)
	).items

const FAMILY = {
	people: [
		{ name: "Mara", you: true, sure: "told" },
		{ name: "Leo", about: "8, picky", sure: "guess" },
	],
	cantEat: [{ who: "Leo", what: "peanuts", sure: "told" }],
	tastes: [{ who: "Leo", text: "likes curry", sure: "guess" }],
	weeknightMinutes: { minutes: 30, sure: "guess" },
}

beforeEach(async () => {
	// A Monday noon: the first three dinners are weeknights.
	vi.useFakeTimers({ now: new Date("2027-01-04T12:00:00Z"), toFake: ["Date"] })
	await freshBuna()
})
afterEach(() => void vi.useRealTimers())

describe("a new household", () => {
	it("is told to start with its kitchen, until that is done", async () => {
		expect((await ok("orient")).firstSteps).toContain("set_up_kitchen")
		expect((await call("orient", {}, "readonly"))?.out.firstSteps).toBeUndefined()
		await setUp({ ...FAMILY, nobodyElseAllergic: true, plan: true })
		expect((await ok("orient")).firstSteps).toBeUndefined()
	})

	it("hears where it stands, and nothing is written, when nothing is sent", async () => {
		await ok("orient")
		const before = stored()
		const said = await setUp()
		expect(said).toMatchObject({ state: "empty", kept: { people: [] } })
		expect(said.askFirst).toHaveLength(2)
		expect(stored()).toBe(before)
		expect(await activity()).toEqual([])
	})

	it("writes down what was said, marks what was assumed, and asks before it plans", async () => {
		const said = await setUp({ ...FAMILY, plan: true })
		expect(said).toMatchObject({
			state: "started",
			askFirst: ["Is there anything else somebody at your table can't eat?"],
			kept: {
				by: { key: "claude", name: "Claude Code" },
				people: [
					{ name: "Mara", you: true, picture: "sheep", cantEat: [] },
					{ name: "Leo", picture: "pig", cantEat: ["Peanuts"] },
				],
				guesses: [
					{ text: "Leo: 8, picky" },
					{ text: "Leo: likes curry" },
					{ text: "Up to 30 minutes on weekdays" },
				],
			},
		})
		expect(said.planned).toBeUndefined()
		expect(await plan()).toEqual([])
		expect(await notes()).toEqual({
			people: "- Mara\n- Leo: 8, picky (guess)\n- Leo: likes curry (guess)",
			safety: "- Leo: no peanuts",
		})
		expect((await ok("orient")).weeknightMaxMinutes).toBe(30)
	})

	it("offers two dishes for each of the next three evenings that everyone can eat, quickly", async () => {
		const { choose } = await setUp(FAMILY)
		expect(choose.map(({ date }: { date: string }) => date)).toEqual([
			"2027-01-04",
			"2027-01-05",
			"2027-01-06",
		])
		const slugs = choose.flatMap(({ dishes }: { dishes: Array<{ slug: string }> }) =>
			dishes.map(({ slug }) => slug),
		)
		expect(new Set(slugs).size).toBe(6)
		for (const slug of slugs) {
			const entry = SHELF.find((other) => other.slug === slug)
			expect(entry?.meal).toBe("dinner")
			expect(entry?.minutes).toBeLessThanOrEqual(30)
			expect([...(entry?.contains ?? []), ...(entry?.mayContain ?? [])]).not.toContain("peanuts")
		}
		// The same ones when asked again.
		expect((await setUp({ servings: { count: 2, sure: "guess" } })).choose).toEqual(choose)
	})

	it("plans what they pick, suggests the rest, and is done", async () => {
		const { choose } = await setUp(FAMILY)
		const [first, second] = choose
		const said = await setUp({
			nobodyElseAllergic: true,
			picks: [{ date: first.date, slug: first.dishes[1].slug }],
			plan: true,
		})
		expect(said).toMatchObject({ state: "ready", askFirst: [] })
		expect(said.choose).toBeUndefined()
		expect(await plan()).toMatchObject([
			{ date: first.date, title: first.dishes[1].title, status: "accepted" },
			{ date: second.date, title: second.dishes[0].title, status: "suggested" },
			{ status: "suggested" },
		])
		expect((await ok("search_recipes")).total).toBe(3)
		expect((await ok("shop")).items.length).toBeGreaterThan(0)

		const before = stored()
		const again = await setUp({ people: [{ name: "Kim", sure: "told" }], plan: true })
		expect(again.next).toContain("already set up")
		expect(stored()).toBe(before)
	})

	it("is taken back whole by one Undo, however many calls it took", async () => {
		await setUp(FAMILY)
		const { runId } = await setUp({ nobodyElseAllergic: true, plan: true })
		const lines = await activity()
		expect(lines).toMatchObject([
			{ runId, undo: "can", summary: "Set up the kitchen and planned 3 dinners" },
		])
		await undo(runId)
		expect(await plan()).toEqual([])
		expect(await notes()).toEqual({})
		expect(await ok("orient")).toMatchObject({ defaultServings: 3 })
		expect((await ok("orient")).weeknightMaxMinutes).toBeUndefined()
		expect((await ok("search_recipes")).total).toBe(0)
		expect(await setUp()).toMatchObject({ state: "empty", kept: { people: [] } })
		// And it can start over.
		expect(await setUp(FAMILY)).toMatchObject({ state: "started" })
	})
})

describe("allergies", () => {
	it("never saves one that was only assumed, and plans nothing until it has an answer", async () => {
		const guess = { cantEat: [{ who: "Leo", what: "fish", sure: "guess" }] }
		const said = await setUp({ ...guess, nobodyElseAllergic: true, plan: true })
		expect(said.askFirst[0]).toContain("Leo: no fish")
		expect(said.planned).toBeUndefined()
		expect((await notes()).safety).toBeUndefined()
		for (const { dishes } of said.choose)
			for (const { slug } of dishes)
				expect(SHELF.find((entry) => entry.slug === slug)?.contains).not.toContain("fish")

		const told = await setUp({ cantEat: [{ who: "Leo", what: "fish", sure: "told" }] })
		expect((await notes()).safety).toBe("- Leo: no fish")
		expect(told.askFirst).toEqual([])
	})

	it("forgets a wrong guess once they said there is nothing more", async () => {
		await setUp({ cantEat: [{ who: "Leo", what: "fish", sure: "guess" }] })
		const said = await setUp({ nobodyElseAllergic: true })
		expect(said.askFirst).toEqual([])
		expect((await notes()).safety).toBeUndefined()
	})

	it("belong to everyone, to me, or to each person named", async () => {
		await setUp({
			people: [{ name: "Mara", you: true, sure: "told" }],
			cantEat: [
				{ who: "everyone", what: "pork", sure: "told" },
				{ who: "me and Leo", what: "sesame", sure: "told" },
			],
		})
		expect((await notes()).safety).toBe("- Household: no pork\n- Mara: no sesame\n- Leo: no sesame")
	})

	it("sent as a taste or about a person are refused, not lost in a note", async () => {
		const said = await setUp({
			people: [{ name: "Leo", about: "allergic to nuts", sure: "told" }],
			tastes: [{ who: "Leo", text: "can't eat egg", sure: "told" }],
		})
		expect(said.notDone.map(({ why }: { why: string }) => why)).toEqual([
			"NOT SAVED. Send an allergy as cantEat.",
			"NOT SAVED. Send an allergy as cantEat.",
		])
		expect((await notes()).people).toBe("- Leo")
	})

	it("rule out a dish that was offered before, and one that is picked anyway", async () => {
		const { choose } = await setUp(FAMILY)
		const withMilk = SHELF.find(
			({ contains, meal }) => meal === "dinner" && contains.includes("milk"),
		)
		const said = await setUp({
			cantEat: [{ who: "Mara", what: "milk", sure: "told" }],
			nobodyElseAllergic: true,
			picks: [{ date: choose[0].date, slug: withMilk?.slug }],
		})
		expect(said.notDone[0].why).toContain("can't eat")
		expect(await plan()).toEqual([])
		for (const { dishes } of said.choose)
			for (const { slug } of dishes)
				expect(SHELF.find((entry) => entry.slug === slug)?.contains).not.toContain("milk")
	})
})

describe("dinners they had planned already", () => {
	it("keep their day, and take Buna's recipe or their own when there is one", async () => {
		const dish = SHELF.find(({ meal, contains }) => meal === "dinner" && contains.length === 0)
		await ok("create_recipe", { title: "Gran's stew", ingredients: ["1 onion"], steps: ["Stew."] })
		const said = await setUp({
			dinners: [
				{ title: String(dish?.title).toUpperCase(), date: "2027-01-05" },
				{ title: "The stew, Gran's" },
				{ title: "Leftover surprise", date: "2027-01-09" },
				{ title: "Too late", date: "2028-01-01" },
			],
			nobodyElseAllergic: true,
		})
		expect(said.notDone.map(({ what }: { what: string }) => what)).toEqual([
			"Leftover surprise",
			"Too late",
		])
		expect(await plan()).toMatchObject([
			{ date: "2027-01-04", title: "Gran's stew", status: "accepted" },
			{ date: "2027-01-05", title: dish?.title, status: "accepted" },
			{ date: "2027-01-09", title: "Leftover surprise", status: "accepted" },
		])
		expect(said.choose).toBeUndefined()
	})

	it("wait for the answer about allergies, then go on the plan by themselves", async () => {
		const said = await setUp({ dinners: [{ title: "Pizza night" }] })
		expect(said.plannedOnceAllergiesAreKnown).toEqual(["Pizza night"])
		expect(await plan()).toEqual([])
		await setUp({ nobodyElseAllergic: true })
		expect(await plan()).toMatchObject([{ title: "Pizza night" }])
	})
})

describe("a Buna that was used before", () => {
	it("keeps the meals on its plan and its settings", async () => {
		await ok("plan_meals", {
			meals: [{ date: "2027-01-04", mealType: "dinner", title: "Eating out" }],
			accepted: true,
		})
		expect((await ok("orient")).firstSteps).toBeUndefined()
		const { choose } = await setUp({ ...FAMILY, servings: { count: 6, sure: "guess" } })
		expect(choose[0].date).toBe("2027-01-05")
		expect((await ok("orient")).defaultServings).toBe(3)
		await setUp({ nobodyElseAllergic: true, plan: true })
		expect((await plan())[0]).toMatchObject({ title: "Eating out" })
	})

	it("starts a new line in Activity when somebody changed something in between", async () => {
		const first = await setUp(FAMILY)
		const { docs } = await ok("read_context")
		const { version } = docs.find(({ kind }: { kind: string }) => kind === "people")
		await ok("update_context", {
			doc: "people",
			expectedVersion: version,
			operations: [{ op: "append", text: "- Leo: plays football on Tuesdays" }],
		})
		const second = await setUp({ nobodyElseAllergic: true, plan: true })
		expect(second.runId).not.toBe(first.runId)
		expect((await notes()).people).toContain("football")
		await undo(second.runId)
		expect(await plan()).toEqual([])
		expect((await notes()).safety).toBe("- Leo: no peanuts")
	})
})

describe("Buna's recipes", () => {
	it("are found by words, meal, time and what to leave out, and saved once", async () => {
		const found = await ok("find_buna_recipes", {
			query: "curry",
			meal: "dinner",
			leaveOut: ["peanuts"],
			maxMins: 60,
		})
		expect(found.total).toBeGreaterThan(0)
		const [{ slug, title }] = found.recipes
		expect(title.toLowerCase()).toContain("curr")
		const { recipes } = await ok("save_buna_recipes", { slugs: [slug, "made-up"] })
		expect(recipes).toMatchObject([{ slug, outcome: "saved" }, { outcome: "failed" }])
		expect((await ok("save_buna_recipes", { slugs: [slug] })).recipes).toMatchObject([
			{ outcome: "exists", recipeId: recipes[0].recipeId },
		])
		expect(await activity()).toMatchObject([{ summary: `Saved ${title}` }])
	})
})

describe("the household's notes and settings", () => {
	it("can be corrected after the set-up, and undone", async () => {
		const { runId } = await ok("update_household", {
			defaultServings: 5,
			schedule: { weekendMaxMinutes: 120 },
		})
		expect(await ok("orient")).toMatchObject({ defaultServings: 5, weekendMaxMinutes: 120 })
		await undo(runId)
		expect((await ok("orient")).defaultServings).toBe(3)

		const change = (expectedVersion: number, text: string) =>
			call("update_context", {
				doc: "safety",
				expectedVersion,
				operations: [{ op: "append", text }],
			})
		expect(await change(1, "no peanuts")).toMatchObject({ isError: true })
		const said = await change(1, "- Leo: no peanuts")
		expect(await notes()).toEqual({ safety: "- Leo: no peanuts" })
		expect(await change(1, "- Leo: no egg")).toMatchObject({ isError: true })
		await undo(said?.out.runId)
		expect(await notes()).toEqual({})
	})

	it("can't be written by a key that only reads", async () => {
		expect(await call("set_up_kitchen", FAMILY, "readonly")).toMatchObject({ isError: true })
	})
})
