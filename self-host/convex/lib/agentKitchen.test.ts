// Setting up a new household with an agent: what is written down, what is asked, what is planned, and
// that one Undo takes it all back.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { kitchenHandlers } from "../../../src/backend/fake/handlers/kitchen"
import { agentActivityHandlers } from "./agentActivity"
import { app, call, freshBuna, ok, SHELF, stored } from "./agentBuna.testkit"

const setUp = (args: object = {}) => ok("set_up_kitchen", args)
const notes = async () => (await ok("orient")).notes ?? {}
const plan = async () =>
	(await ok("plan")).meals as Array<{ date: string; status: string; title: string }>
const undo = (runId: string) => app(agentActivityHandlers["changeLog:undoRunPublic"], { runId })
const activity = async () =>
	(
		await app<{
			items: Array<{ what: string; count: number; undo?: { runId: string; state: string } }>
		}>(agentActivityHandlers["activityEvents:list"])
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

	it("is no longer new once a dinner is planned another way", async () => {
		const { choose } = await setUp({ ...FAMILY, nobodyElseAllergic: true })
		const [first, ...rest] = choose.map(({ date }: { date: string }) => ({
			date,
			mealType: "dinner",
			title: "Pizza night",
		}))
		await ok("plan_meals", { meals: [first] })
		expect((await ok("orient")).firstSteps).toContain("set_up_kitchen")
		await ok("plan_meals", { meals: rest })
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
		expect(lines).toMatchObject([{ what: "setUpKitchen", count: 3, undo: { runId, state: "can" } }])
		await undo(runId)
		expect(await plan()).toEqual([])
		expect(await notes()).toEqual({})
		expect(await ok("orient")).toMatchObject({ defaultServings: 3 })
		expect((await ok("orient")).weeknightMaxMinutes).toBeUndefined()
		expect((await ok("search_recipes")).total).toBe(0)
		expect(await setUp()).toMatchObject({ state: "empty", kept: { people: [] } })
		// And it can start over.
		expect((await ok("orient")).firstSteps).toContain("set_up_kitchen")
		expect(await setUp(FAMILY)).toMatchObject({ state: "started" })
	})
})

describe("allergies", () => {
	it("never saves one that was only assumed, and plans nothing until it has an answer", async () => {
		const guess = { cantEat: [{ who: "Leo", what: "fish", sure: "guess" }] }
		const said = await setUp({ ...guess, nobodyElseAllergic: true, plan: true })
		expect(said.askFirst[0]).toContain("Leo can't have fish")
		expect(said.planned).toBeUndefined()
		expect((await notes()).safety).toBeUndefined()
		for (const { dishes } of said.choose)
			for (const { slug } of dishes)
				expect(SHELF.find((entry) => entry.slug === slug)?.contains).not.toContain("fish")

		const told = await setUp({ cantEat: [{ who: "Leo", what: "fish", sure: "told" }] })
		expect((await notes()).safety).toBe("- Leo: no fish")
		expect(told.askFirst).toEqual([])
	})

	it("keeps asking about a guess until it is confirmed or taken back", async () => {
		const leo = (what: string, sure: string) => ({ cantEat: [{ who: "Leo", what, sure }] })
		await setUp({ people: [{ name: "Leo", sure: "told" }], ...leo("dairy", "guess") })
		const said = await setUp({ nobodyElseAllergic: true, plan: true })
		expect(said.askFirst[0]).toContain("Leo can't have dairy")
		expect(said.next).toContain("as told or as wrong")
		expect(await plan()).toEqual([])
		// Another word for the same.
		expect((await setUp(leo("milk", "told"))).askFirst).toEqual([])
		expect((await notes()).safety).toBe("- Leo: no milk")
		await setUp(leo("fish", "guess"))
		expect((await setUp(leo("fish", "wrong"))).askFirst).toEqual([])
		expect((await notes()).safety).toBe("- Leo: no milk")
	})

	it("said again more strictly are written down again", async () => {
		for (const what of ["raw fish", "severe fish allergy"])
			await setUp({ cantEat: [{ who: "Leo", what, sure: "told" }] })
		expect((await notes()).safety).toBe("- Leo: raw fish\n- Leo: severe fish allergy")
	})

	it("guessed are answered only by the same words, not by a narrower food", async () => {
		const leo = (what: string, sure: string) => ({ cantEat: [{ who: "Leo", what, sure }] })
		await setUp({ people: [{ name: "Leo", sure: "told" }], ...leo("nuts", "guess") })
		const everyone = { cantEat: [{ who: "everyone", what: "nuts", sure: "wrong" }] }
		expect((await setUp({ ...everyone, nobodyElseAllergic: true })).askFirst).toHaveLength(1)
		for (const [what, sure] of [
			["peanuts", "wrong"],
			["almonds", "told"],
		]) {
			const said = await setUp({ ...leo(what, sure), nobodyElseAllergic: true, plan: true })
			expect(said.askFirst[0], what).toContain("nuts")
		}
		expect(await plan()).toEqual([])
		const told = await setUp(leo("almonds", "wrong"))
		expect(told.notDone[0].why).toContain("written down as told")
		expect((await setUp({ ...leo("nuts", "wrong"), plan: true })).planned).toHaveLength(3)
	})

	it("are looked for in the household's own copy of one of Buna's recipes, and on the plan", async () => {
		const fish = SHELF.find(
			({ meal, contains, title }) =>
				meal === "dinner" && contains.includes("fish") && !/fish|salmon|tuna|cod/i.test(title),
		)
		const { recipes } = await ok("save_buna_recipes", { slugs: [fish?.slug] })
		await ok("plan_meals", {
			meals: [{ date: "2027-01-08", mealType: "dinner", recipeId: recipes[0].recipeId }],
		})
		const said = await setUp({
			...FAMILY,
			cantEat: [{ who: "Leo", what: "fish", sure: "told" }],
			dinners: [{ title: fish?.title }],
			nobodyElseAllergic: true,
		})
		expect(said.notDone[0]).toMatchObject({ what: fish?.title })
		expect(said.notDone[0].why).toContain("Leo: no fish")
		expect(said.onThePlanBefore[0].warning).toContain("Leo: no fish")
		expect(await plan()).toHaveLength(1)
	})

	it("reach the dishes the app offers too, also one that was only assumed", async () => {
		const fish = SHELF.find(({ recipe }) => JSON.stringify(recipe.ingredients).includes("salmon"))
		const { recipes } = await ok("save_buna_recipes", { slugs: [fish?.slug] })
		const offered = async () => {
			await app(kitchenHandlers["kitchenDinners:prepareBoard"])
			const { dishes } = await app<{ dishes: Array<{ key: string }> }>(
				kitchenHandlers["kitchen:board"],
			)
			return dishes.map(({ key }) => key)
		}
		expect(await offered()).toEqual([recipes[0].recipeId])
		const { runId } = await setUp({ cantEat: [{ who: "Leo", what: "fish", sure: "guess" }] })
		expect(await offered()).toEqual([])
		await setUp({ cantEat: [{ who: "Leo", what: "fish", sure: "wrong" }] })
		expect(await offered()).toEqual([recipes[0].recipeId])
		await undo(runId)
		await setUp({ cantEat: [{ who: "Leo", what: "fish", sure: "told" }] })
		expect(await offered()).toEqual([])
	})

	it("let a pick wait for the answer, and leave it out if that rules it out", async () => {
		const { choose } = await setUp({
			people: [{ name: "Leo", sure: "told" }],
			cantEat: [{ who: "Leo", what: "fish", sure: "guess" }],
		})
		const picks = choose.map(({ date, dishes }: { date: string; dishes: [{ slug: string }] }) => ({
			date,
			slug: dishes[0].slug,
		}))
		const waits = await setUp({ picks })
		expect(waits.plannedOnceAllergiesAreKnown).toHaveLength(3)
		expect(await plan()).toEqual([])
		await setUp({
			cantEat: [{ who: "Leo", what: "fish", sure: "wrong" }],
			nobodyElseAllergic: true,
		})
		expect(await plan()).toHaveLength(3)
	})

	it("that couldn't be saved leave the question open, and nothing is planned", async () => {
		const long = { cantEat: [{ who: "Leo", what: "peanuts ".repeat(24).trim(), sure: "told" }] }
		for (const who of ["A", "B", "C", "D", "E", "F"])
			await setUp({ cantEat: [{ ...long.cantEat[0], who }], nobodyElseAllergic: true, plan: false })
		expect((await setUp()).askFirst.length).toBeGreaterThan(0)
	})

	it("in words Buna doesn't know are saved, told, and left for the agent to read", async () => {
		const said = await setUp({
			people: [{ name: "Leo", sure: "told" }],
			cantEat: [{ who: "Leo", what: "Erdnüsse", sure: "told" }],
			nobodyElseAllergic: true,
			plan: true,
		})
		expect((await notes()).safety).toBe("- Leo: Erdnüsse")
		expect(said.notDone[0]).toMatchObject({ what: "Erdnüsse" })
		expect(said.planned).toBeUndefined()
		expect(said.choose[0].dishes[0].ingredients.length).toBeGreaterThan(0)
		const [{ date, dishes }] = said.choose
		expect((await setUp({ picks: [{ date, slug: dishes[0].slug }] })).planned).toHaveLength(1)
	})

	it("said after the kitchen is set up are refused by name", async () => {
		await setUp({ ...FAMILY, nobodyElseAllergic: true, plan: true })
		const said = await setUp({ cantEat: [{ who: "Leo", what: "egg", sure: "told" }] })
		expect(said.notDone[0]).toMatchObject({ what: "Leo: egg" })
		const { recipes } = await ok("find_buna_recipes", { query: "peanut" })
		for (const { allergens } of recipes) expect(allergens.contains).not.toContain("peanuts")
	})

	it("rule out a dinner that was planned already, also the household's own", async () => {
		await ok("create_recipe", {
			title: "Gran's noodles",
			ingredients: ["200 g peanuts"],
			steps: ["Fry."],
		})
		const withPeanuts = SHELF.find(({ contains }) => contains.includes("peanuts"))
		await setUp({ dinners: [{ title: String(withPeanuts?.title) }, { title: "Gran's noodles" }] })
		const said = await setUp({ ...FAMILY, nobodyElseAllergic: true })
		expect(said.notDone.map(({ what }: { what: string }) => what)).toEqual([
			withPeanuts?.title,
			"Gran's noodles",
		])
		expect(await plan()).toEqual([])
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

	it("in a name, about a person or as a taste refuse the whole call, and nothing is written", async () => {
		await ok("orient")
		const before = stored()
		const leo = { name: "Leo", sure: "told" }
		for (const facts of [
			{ people: [{ ...leo, about: "8, allergic to milk, eggs and peanuts" }] },
			{ people: [{ ...leo, name: "Leo (peanuts)" }] },
			{ people: [{ ...leo, name: "Leo, no dairy" }] },
			{ cantEat: [{ who: "Leo (coeliac)", what: "wheat", sure: "told" }] },
			{ tastes: [{ who: "Leo, allergic to nuts", text: "loves curry", sure: "told" }] },
			{ tastes: [{ text: "We don't eat meat", sure: "told" }] },
		]) {
			const said = await call("set_up_kitchen", { ...facts, nobodyElseAllergic: true, plan: true })
			expect(said, JSON.stringify(facts)).toMatchObject({ isError: true })
			expect(said?.text).toContain("cantEat")
			expect(stored()).toBe(before)
		}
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

describe("what comes in several calls", () => {
	it("knows one person by one name, and marks a guessed one until it is said", async () => {
		const jose = "José"
		await setUp({ people: [{ name: jose.normalize("NFD"), you: true, sure: "guess" }] })
		expect((await notes()).people).toBe("- José (guess)")
		const said = await setUp({
			people: [
				{ name: jose, sure: "told" },
				{ name: "Kim", sure: "told" },
				{ name: "me", sure: "told" },
			],
			tastes: [{ who: "José and Kim", text: "loves curry", sure: "told" }],
			cantEat: [{ who: "both of us", what: "pork", sure: "told" }],
		})
		expect(said.kept.people).toHaveLength(2)
		expect(said.kept.guesses).toEqual([])
		expect((await notes()).people).toBe("- José\n- Kim\n- José: loves curry\n- Kim: loves curry")
		expect((await notes()).safety).toBe("- Household: no pork")
	})

	it("says that a guess didn't replace what the household set", async () => {
		const said = await setUp({ servings: { count: 5, sure: "guess" } })
		expect(said.notDone).toEqual([
			{ what: "Dinner for 5", why: "Buna is set to 3. If that is wrong, send it as told." },
		])
	})

	it("shows the open dishes again when nothing is sent, and new evenings once those have passed", async () => {
		const { choose } = await setUp(FAMILY)
		expect(await setUp()).toMatchObject({ state: "started", choose })
		vi.setSystemTime(new Date("2027-01-10T12:00:00Z"))
		const said = await setUp({ nobodyElseAllergic: true, plan: true })
		expect(said.planned[0].date).toBe("2027-01-10")
	})

	it("counts all its dinners in one line, and starts another after some days", async () => {
		const { choose } = await setUp({ ...FAMILY, nobodyElseAllergic: true })
		const pick = (n: number) => ({ date: choose[n].date, slug: choose[n].dishes[0].slug })
		const first = await setUp({ picks: [pick(0), pick(1)] })
		vi.setSystemTime(new Date("2027-01-05T12:00:00Z"))
		const { onThePlanBefore } = await setUp({ picks: [pick(2)] })
		expect(onThePlanBefore).toHaveLength(1)
		expect(await activity()).toMatchObject([
			{ what: "setUpKitchen", count: 3, undo: { runId: first.runId } },
		])
	})

	it("doesn't go on with a line that is days old", async () => {
		const first = await setUp(FAMILY)
		vi.setSystemTime(new Date("2027-01-08T12:00:00Z"))
		expect((await setUp({ nobodyElseAllergic: true })).runId).not.toBe(first.runId)
	})

	it("asks who eats before it is done", async () => {
		const said = await setUp({ nobodyElseAllergic: true, plan: true })
		expect(said.planned).toHaveLength(3)
		expect(said.askFirst).toEqual(["Who eats with you? First names are enough."])
		const done = await setUp({ people: [{ name: "Kim", sure: "told" }], plan: true })
		expect(done.state).toBe("ready")
		expect(await plan()).toHaveLength(3)
	})
})

describe("dinners they had planned already", () => {
	it("make room for each other", async () => {
		await setUp({
			dinners: [{ title: "Pizza" }, { title: "Tacos", date: "2027-01-04" }],
		})
		await setUp({ dinners: [{ title: "Pizza", date: "2027-01-08" }], nobodyElseAllergic: true })
		expect(await plan()).toMatchObject([
			{ date: "2027-01-04", title: "Tacos" },
			{ date: "2027-01-08", title: "Pizza" },
		])
	})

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
			"Too late",
			"Leftover surprise",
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
		const waiting = [{ date: "2027-01-04", title: "Pizza night" }]
		expect(said.plannedOnceAllergiesAreKnown).toEqual(waiting)
		// Another chat that asks where it stands hears of it too.
		expect((await setUp()).plannedOnceAllergiesAreKnown).toEqual(waiting)
		expect(await plan()).toEqual([])
		await setUp({ nobodyElseAllergic: true })
		expect(await plan()).toMatchObject([{ title: "Pizza night" }])
	})

	it("say so when another dinner took the evening while they waited", async () => {
		await setUp({ dinners: [{ title: "Pizza night", date: "2027-01-05" }] })
		await ok("plan_meals", {
			meals: [{ date: "2027-01-05", mealType: "dinner", title: "Soup" }],
		})
		expect((await setUp()).plannedOnceAllergiesAreKnown).toBeUndefined()
		const { notDone } = await setUp({ nobodyElseAllergic: true })
		expect(notDone).toContainEqual({
			what: "Pizza night",
			why: "Dinner on 2027-01-05 is decided already.",
		})
		expect(await plan()).toMatchObject([{ title: "Soup" }])
	})

	it("say when a recipe is for fewer than they cook for", async () => {
		const small = SHELF.find(({ meal, recipe }) => meal === "dinner" && recipe.servings === 2)
		const { planned } = await setUp({
			people: [{ name: "Leo", sure: "told" }],
			servings: { count: 4, sure: "told" },
			nobodyElseAllergic: true,
			picks: [{ date: "2027-01-05", slug: small?.slug }],
		})
		expect(planned[0].warning).toContain("for 2, and they cook for 4")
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
		expect(await activity()).toMatchObject([{ what: "saved", count: 1, dishes: [{ title }] }])
	})

	it("says how many the household's notes left out, and takes candlenuts for nuts", async () => {
		const rendang = { query: "rendang" }
		expect((await ok("find_buna_recipes", rendang)).recipes[0].slug).toBe("beef-rendang")
		const without = await ok("find_buna_recipes", { ...rendang, leaveOut: ["nuts"] })
		expect(JSON.stringify(without.recipes)).not.toContain("beef-rendang")
		await setUp({ cantEat: [{ who: "everyone", what: "nuts", sure: "told" }] })
		const noted = await ok("find_buna_recipes", rendang)
		expect(JSON.stringify(noted.recipes)).not.toContain("beef-rendang")
		expect(noted.leftOutForYourNotes).toBeGreaterThan(0)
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
