// Onboarding through its interface on the fake backend: who eats here lands where every agent reads it,
// the chosen dishes become dinners with their groceries and teach what this household likes, "choose
// for me" teaches nothing, all of it can be taken back, and Skip leaves an answer so the gate lets go.
import { describe, expect, test } from "vitest"
import { type ActionResult, createRegistry, createRunner, undoRun } from "@/actions"
import { api } from "@/backend"
import { createFakeBackend, fakeDomainError } from "@/backend/fake"
import { setUp } from "@/backend/fake/handlers/kitchen"
import { boardSchema, kitchenSchema } from "@/backend/schemas/kitchen"
import { onboardingStateSchema } from "@/backend/schemas/onboarding"
import { upcomingCalendarSchema } from "@/backend/schemas/plan"
import { createScreenContext } from "@/context/screen-context"
import {
	connectAgent,
	STARTERS,
	type Starter,
	seedFirstKitchen,
} from "../../../fixtures/household/first-kitchen"
import { onboardingActions } from "./index"

function setup(dishes?: readonly Starter[]) {
	const fake = createFakeBackend()
	const household = seedFirstKitchen(fake.db, dishes)
	const runner = createRunner({
		registry: createRegistry([...onboardingActions, undoRun]),
		client: fake.client,
		screen: createScreenContext(),
	})
	const run = (name: string, input: unknown = {}) => runner.run(name, input, { source: "test" })
	const kitchen = async () => kitchenSchema.parse(await fake.client.query(api.kitchen.get, {}))
	/** As the page reads them: chosen first for what they can't eat now. */
	const board = async () => {
		const read = async () => boardSchema.parse(await fake.client.query(api.kitchen.board, {}))
		if (!(await read()).prepared) await fake.client.action(api.kitchenDinners.prepareBoard, {})
		return (await read()).dishes
	}
	const state = async () =>
		onboardingStateSchema.parse(await fake.client.query(api.agent.onboarding.getState, {}))
	const keysOf = async (...titles: string[]) => {
		const dishes = await board()
		return titles.map((title) => dishes.find((dish) => dish.title === title)?.key ?? title)
	}
	const dinners = () =>
		fake.db
			.all("mealSlots")
			.filter((slot) => slot.deletedAt === undefined)
			.map((slot) => [slot.date, fake.db.get(String(slot.recipeId))?.title, slot.status])
	const note = (kind: string) => fake.db.all("contextDocs").find((d) => d.kind === kind)?.content
	const groceries = () =>
		fake.db
			.all("shoppingItems")
			.filter((item) => item.archivedAt === undefined)
			.map((item) => item.name)
	const write = (kind: string, content: string) => {
		const doc = fake.db.all("contextDocs").find((d) => d.kind === kind)
		if (doc) fake.db.patch(doc._id, { content })
		else fake.db.insert("contextDocs", { kind, content, version: 2 })
	}
	/** Who eats here, each with all they can't eat, in one line each. */
	const table = async () =>
		(await kitchen()).people.map(({ name, cantEat, rules }) =>
			[name, ...cantEat, ...rules].join(", "),
		)
	const ctx = { db: fake.db, now: Date.now }
	return {
		...{ fake, ctx, household, run, kitchen, table, board, state, keysOf, dinners },
		...{ note, write, groceries },
	}
}

const FROM = "2026-12-28"
const today = () => new Date().toISOString().slice(0, 10)
const TABLE = {
	people: [
		{ name: "Ana", addFoods: [] },
		{ name: "Sam", addFoods: ["Shellfish"] },
		{ name: "Mia", addFoods: ["Nuts", "Kiwi"] },
	],
}

describe("set_up_kitchen", () => {
	test("people, foods and headcount land in the notes every agent reads", async () => {
		const { fake, household, run, kitchen, note } = setup()
		expect(await kitchen()).toMatchObject({ state: "empty", people: [{ name: "Ana", you: true }] })
		expect(await run("set_up_kitchen", TABLE)).toMatchObject({ ok: true })
		expect(note("people")).toBe("## Ana\n\n## Sam\n\n## Mia")
		expect(note("safety")).toBe("- Sam: no shellfish\n- Mia: no nuts\n- Mia: no kiwi")
		expect(fake.db.get(household.householdId)?.defaultServings).toBe(3)
		expect(await kitchen()).toMatchObject({
			state: "ready",
			by: null,
			people: [
				{ name: "Ana", picture: "sheep", cantEat: [] },
				{ name: "Sam", picture: "pig", cantEat: ["Shellfish"] },
				{ name: "Mia", picture: "duck", cantEat: ["Nuts", "Kiwi"] },
			],
		})
	})

	test("saying it again changes nothing; somebody left out leaves with their foods", async () => {
		const { run, kitchen, note } = setup()
		await run("set_up_kitchen", TABLE)
		const first = await kitchen()
		await run("set_up_kitchen", TABLE)
		expect(await kitchen()).toEqual(first)
		await run("set_up_kitchen", { people: TABLE.people.slice(0, 2) })
		expect((await kitchen()).people.map((person) => person.name)).toEqual(["Ana", "Sam"])
		expect(note("safety")).toBe("- Sam: no shellfish")
	})

	test("the signed-in person is one person, by any name the notes give them, and never leaves", async () => {
		const { fake, ctx, household, table, note, kitchen } = setup()
		fake.db.patch(household.userIds.ana, { name: "Ana Popescu" })
		expect(await table()).toEqual(["Ana"])
		setUp(ctx, { people: [{ name: "Ana Popescu", cantEat: ["fish"] }, { name: "Sam" }] })
		expect(await table()).toEqual(["Ana, Fish", "Sam"])
		setUp(ctx, { people: [{ name: "Sam" }] })
		expect(await table()).toEqual(["Ana, Fish", "Sam"])
		setUp(ctx, { people: [{ name: "Annie", you: true }, { name: "Sam" }] })
		expect(await table()).toEqual(["Annie, Fish", "Sam"])
		expect(note("people")).toBe("## Annie\n\n## Sam")
		expect((await kitchen()).people[0]).toMatchObject({ you: true, picture: "sheep" })
		// The account keeps its own name.
		expect(fake.db.get(household.userIds.ana)?.name).toBe("Ana Popescu")
	})

	test("a safety line about somebody without a card counts, stays, and is theirs once they sit down", async () => {
		const { write, run, table, kitchen, board, note } = setup()
		const lines = "- Leo: no shellfish\n- Leo: no fish\n- Mia: allergic to kiwi"
		write("safety", `${lines}\n- Tom: no known allergies\n- Household: no pork`)
		expect(await kitchen()).toMatchObject({
			people: [{ name: "Ana", cantEat: [] }],
			householdCantEat: ["Pork"],
			householdRules: ["Leo: no shellfish", "Leo: no fish", "Mia: allergic to kiwi"],
			notLookedFor: [{ who: "Mia", what: "allergic to kiwi" }],
		})
		expect((await board()).map((dish) => dish.title)).not.toContain("Fish tacos")
		await run("set_up_kitchen", { people: [{ name: "Ana" }] })
		expect(note("safety")).toContain(lines)
		await run("set_up_kitchen", {
			people: [{ name: "Ana" }, { name: "Leo", removeFoods: ["Fish"] }],
		})
		expect(await table()).toEqual(["Ana", "Leo, Shellfish"])
	})

	test('"no known allergies" goes once there is one, and "none" is never written down as a food', async () => {
		const { write, run, table, note } = setup()
		write("safety", "- Tom: no known allergies\n- Mia: no known allergies")
		await run("set_up_kitchen", {
			people: [
				{ name: "Ana" },
				{ name: "Tom", addFoods: ["Nuts"] },
				{ name: "Mia", addFoods: ["none"] },
			],
		})
		expect(note("safety")).toBe("- Mia: no known allergies\n- Tom: no nuts")
		expect(await table()).toEqual(["Ana", "Tom, Nuts", "Mia"])
	})

	test("only what was said changes: an allergy an agent added meanwhile stays", async () => {
		const { run, table, write, note } = setup()
		await run("set_up_kitchen", TABLE)
		write("safety", `${note("safety")}\n- Sam: no milk\n- Mia: eggs only baked`)
		const people = [
			{ name: "Ana", addFoods: [] },
			{ name: "Sam", addFoods: ["Celery", "milk"], removeFoods: ["Shellfish"] },
			{ name: "Mia" },
		]
		expect(await run("set_up_kitchen", { people })).toMatchObject({ ok: true })
		expect(await table()).toEqual(["Ana", "Sam, Milk, Celery", "Mia, Nuts, Kiwi, Eggs only baked"])
	})

	test("a name put right keeps the picture, the foods and their own words", async () => {
		const { run, kitchen, write, note } = setup()
		await run("set_up_kitchen", TABLE)
		write("safety", `${note("safety")}\n- Mia: eggs only baked`)
		const mia = (await kitchen()).people[2]
		const people = [{ name: "Ana" }, { key: mia?.key, name: "Mía", addFoods: ["Milk"] }]
		const gone = [String((await kitchen()).people[1]?.key)]
		await run("set_up_kitchen", { people, gone })
		expect((await kitchen()).people).toMatchObject([
			{ name: "Ana" },
			{ ...mia, name: "Mía", cantEat: ["Nuts", "Kiwi", "Milk"], rules: ["Eggs only baked"] },
		])
		// Sent again after a lost answer, they are who they are, and nobody else has to leave.
		expect(await run("set_up_kitchen", { people, gone })).toMatchObject({ ok: true })
		expect((await kitchen()).people).toHaveLength(2)
	})

	test("a food of the whole household isn't taken off while somebody without a card may have it", async () => {
		const { run, table, write, note } = setup()
		write("safety", "- Household: no pork\n- Tom: no kiwi")
		const ana = { key: "you", name: "Ana", removeFoods: ["Pork"] }
		expect(await run("set_up_kitchen", { people: [ana], gone: [] })).toMatchObject({
			ok: false,
			code: "invalid_request",
		})
		expect(note("safety")).toBe("- Household: no pork\n- Tom: no kiwi")
		await run("set_up_kitchen", { people: [ana, { name: "Tom", addFoods: [] }], gone: [] })
		expect(await table()).toEqual(["Ana", "Tom, Kiwi, Pork"])
	})

	test("only who is said to be gone leaves; somebody an agent added meanwhile stays, allergy and all", async () => {
		const { run, table, kitchen, write, note } = setup()
		await run("set_up_kitchen", TABLE)
		const [ana, sam, mia] = (await kitchen()).people.map(({ key }) => key)
		write("people", `${note("people")}\n\n## Tom`)
		write("safety", `${note("safety")}\n- Tom: no eggs`)
		await run("set_up_kitchen", { people: [{ key: ana, name: "Ana" }], gone: [sam] })
		expect(await table()).toEqual(["Ana", "Mia, Nuts, Kiwi", "Tom, Eggs"])
		// A name somebody has already; and two who swap theirs.
		const people = [
			{ key: ana, name: "Ana" },
			{ key: mia, name: "Tom" },
		]
		expect(await run("set_up_kitchen", { people, gone: [] })).toMatchObject({
			code: "name_conflict",
		})
		const tom = (await kitchen()).people[2]?.key
		await run("set_up_kitchen", { people: [...people, { key: tom, name: "Mia" }], gone: [] })
		expect(await table()).toEqual(["Ana", "Tom, Nuts, Kiwi", "Mia, Eggs"])
		// The signed-in person as well.
		const mine = { key: ana, name: "Tom", addFoods: ["Fish"] }
		await run("set_up_kitchen", { people: [{ key: mia, name: "Ana" }, mine], gone: [] })
		expect(await table()).toEqual(["Tom, Fish", "Ana, Nuts, Kiwi", "Mia, Eggs"])
	})

	test("what nobody could eat is fine for one of them: from then on it stands with the others", async () => {
		const { run, kitchen, write, note } = setup()
		write("safety", "- Household: no nuts\n- Everyone: no pork")
		const people = [{ name: "Ana" }, { name: "Sam", removeFoods: ["Nuts"] }, { name: "Mia" }]
		await run("set_up_kitchen", { people })
		expect(note("safety")).toBe("- Everyone: no pork\n- Ana: no nuts\n- Mia: no nuts")
		expect(await kitchen()).toMatchObject({
			householdCantEat: ["Pork"],
			people: [{ cantEat: ["Nuts"] }, { cantEat: [] }, { cantEat: ["Nuts"] }],
		})
	})

	test("a diet and somebody's own words are saved as they are said", async () => {
		const { run, table, note } = setup()
		const addFoods = ["Vegetarian", "Eggs only baked", "Nuts (severe)"]
		await run("set_up_kitchen", { people: [{ name: "Ana", addFoods }] })
		expect(note("safety")).toBe("- Ana: vegetarian\n- Ana: Eggs only baked\n- Ana: Nuts (severe)")
		expect(await table()).toEqual(["Ana, Vegetarian, Eggs only baked, Nuts (severe)"])
	})

	test("Buna's question about allergies leaves the agent's name on the kitchen", async () => {
		const { ctx, run, kitchen } = setup()
		const by = { key: "claude", name: "Claude" }
		setUp(ctx, { people: [{ name: "Ana" }, { name: "Sam" }], by, askedCantEat: false })
		expect(await kitchen()).toMatchObject({ state: "started", by })
		await run("set_up_kitchen", TABLE)
		expect(await kitchen()).toMatchObject({ state: "ready", by })
	})

	test("an allergy the agent only assumed is no fact: it waits for an answer, off the dishes", async () => {
		const { ctx, run, kitchen, table, board, note } = setup()
		const people = [{ name: "Ana" }, { name: "Leo", cantEat: ["milk"] }]
		setUp(ctx, {
			people,
			by: { key: "claude", name: "Claude" },
			assumed: [{ who: "Leo", food: "Fish" }],
		})
		expect(await kitchen()).toMatchObject({
			state: "started",
			assumedAllergies: [{ who: "Leo", what: "no fish" }],
		})
		expect(await table()).toEqual(["Ana", "Leo, Milk"])
		expect(note("safety")).toBe("- Leo: no milk")
		expect((await board()).map((dish) => dish.title)).not.toContain("Fish tacos")

		// Another food said of the same person is no answer; the name it goes by follows a new one.
		const leo = (await kitchen()).people[1]?.key
		await run("change_person", { key: leo, name: "Leon", addFoods: ["Nuts"] })
		expect((await kitchen()).assumedAllergies).toEqual([{ who: "Leon", what: "no fish" }])
		await run("change_person", { key: leo, addFoods: ["Fish"] })
		expect(await kitchen()).toMatchObject({ state: "ready", assumedAllergies: [] })
	})

	test("Buna's two questions answer everything that was assumed", async () => {
		const { ctx, run, kitchen, board } = setup()
		const assumed = [{ who: "Household", food: "Fish" }]
		setUp(ctx, { people: [{ name: "Ana" }], by: { key: "claude", name: "Claude" }, assumed })
		await run("set_up_kitchen", { people: [{ name: "Ana", addFoods: [] }] })
		expect(await kitchen()).toMatchObject({ state: "ready", assumedAllergies: [] })
		expect((await board()).map((dish) => dish.title)).toContain("Fish tacos")
	})

	test("a guess they weren't shown stays open, also when somebody gets a new name; and the kitchen waits for it", async () => {
		const { ctx, run, kitchen } = setup()
		const by = { key: "claude", name: "Claude" }
		const assumed = [
			{ who: "Leo", food: "fish" },
			{ who: "Leo", food: "nuts" },
			{ who: "Household", food: "pork" },
		]
		setUp(ctx, { people: [{ name: "Ana" }, { name: "Leo" }], by, assumed })
		const asked = (await kitchen()).people.map(({ key, name }) => ({
			key,
			name: name === "Leo" ? "Leon" : name,
			addFoods: [],
		}))
		const seen = [{ who: "Leo", what: "no fish" }]
		await run("set_up_kitchen", { people: asked, gone: [], seen })
		expect(await kitchen()).toMatchObject({
			state: "started",
			assumedAllergies: [
				{ who: "Leon", what: "no nuts" },
				{ who: "Household", what: "no pork" },
			],
		})
		const rest = (await kitchen()).assumedAllergies
		await run("set_up_kitchen", { people: asked, gone: [], seen: rest })
		expect(await kitchen()).toMatchObject({ state: "ready", assumedAllergies: [] })
	})

	test("nobody at all is refused before anything is sent", async () => {
		const { run, note } = setup()
		expect(await run("set_up_kitchen", { people: [] })).toMatchObject({
			ok: false,
			code: "invalid_input",
			outcome: "not_sent",
		})
		expect(note("people")).toBeUndefined()
	})

	test("a name longer than anybody could type here is saved again as it stands", async () => {
		const { ctx, run, kitchen, table } = setup()
		const name = "Maximiliana-Alexandra-Theodora-Ida"
		setUp(ctx, { people: [{ name: "Ana" }, { name }], askedCantEat: false })
		const people = (await kitchen()).people.map(({ key, name }) => ({ key, name, addFoods: [] }))
		expect(await run("set_up_kitchen", { people, gone: [] })).toMatchObject({ ok: true })
		expect(await table()).toEqual(["Ana", name])
		expect((await kitchen()).state).toBe("ready")
	})

	test("people without a word about foods leave the question open", async () => {
		const { run, kitchen } = setup()
		await run("set_up_kitchen", { people: [{ name: "Ana" }, { name: "Leo", addFoods: [] }] })
		expect((await kitchen()).state).toBe("started")
	})

	test("more than ten are refused as the backend refuses them", async () => {
		const { run, note } = setup()
		const people = Array.from({ length: 11 }, (_, index) => ({ name: `Kid ${index}` }))
		expect(await run("set_up_kitchen", { people })).toMatchObject({
			ok: false,
			message: "Name 1 to 10 people.",
		})
		expect(note("people")).toBeUndefined()
	})
})

describe("the dishes to choose from", () => {
	test("what somebody can't eat changed: none are shown until they are chosen afresh", async () => {
		const { fake, run, board } = setup()
		const read = async () => boardSchema.parse(await fake.client.query(api.kitchen.board, {}))
		await board()
		expect(await read()).toMatchObject({ prepared: true })
		await run("set_up_kitchen", { people: [{ name: "Ana", addFoods: ["Fish"] }] })
		expect(await read()).toEqual({ prepared: false, dishes: [], unchecked: [] })
		expect(await board()).not.toHaveLength(0)
	})

	test("mixed kinds, none with a food somebody here can't eat", async () => {
		const { run, board } = setup()
		expect(await board()).toHaveLength(12)
		await run("set_up_kitchen", { people: [{ name: "Ana", addFoods: ["Fish", "Eggs"] }] })
		const titles = (await board()).map((dish) => dish.title)
		expect(titles).toContain("Red lentil curry")
		for (const gone of ["Fish tacos", "Garlic butter salmon", "Shakshuka", "Oyakodon"])
			expect(titles).not.toContain(gone)
	})

	test.each([
		["- Ana: no nuts and sesame", "Fish tacos", "Aubergine with tahini"],
		["- Ana: allergic to milk", "Red lentil curry", "Pasta with mascarpone"],
		["- Household: vegetarian", "French ratatouille", "Oyakodon"],
	])("a list, or their own words, count as well: %s", async (line, stays, gone) => {
		const dish = { minutes: 20, picture: "", kind: "New" }
		const { write, board } = setup([
			...STARTERS,
			{ ...dish, title: "Aubergine with tahini", ingredients: ["2 aubergines", "3 tbsp tahini"] },
			{ ...dish, title: "Pasta with mascarpone", ingredients: ["400 g pasta", "250 g mascarpone"] },
		])
		write("safety", line)
		const titles = (await board()).map((each) => each.title)
		expect(titles).toContain(stays)
		expect(titles).not.toContain(gone)
	})

	test("a dinner the agent brought along says who can't eat it, and is only planned when it is chosen", async () => {
		const { ctx, run, board, keysOf, dinners } = setup()
		connectAgent(ctx, { key: "claude", name: "Claude" })
		const clashes = async () => (await board()).slice(0, 2).map((dish) => dish.clashes)
		expect(await clashes()).toEqual([[], []])
		const leo = { name: "Leo", addFoods: ["Fish"] }
		await run("set_up_kitchen", { people: [{ name: "Ana" }, leo] })
		expect(await clashes()).toEqual([[{ person: "Leo", allergy: "fish" }], []])

		const suggested = await run("choose_dinners", { fromDate: FROM })
		expect(dinners().map(([, title]) => title)).not.toContain("Fish tacos")
		await run("undo_run", { runId: suggested.ok ? suggested.runId : "" })
		const chosen = { dishKeys: await keysOf("Fish tacos"), fromDate: FROM }
		expect(await run("choose_dinners", chosen)).toMatchObject({ ok: true })
		expect(dinners().map(([, title]) => title)).toEqual(["Fish tacos"])
	})

	test("one the agent brought along and nobody wants is left out, chosen or suggested", async () => {
		const { ctx, run, keysOf, dinners } = setup()
		connectAgent(ctx, { key: "claude", name: "Claude" })
		const [tacos, ratatouille] = await keysOf("Fish tacos", "French ratatouille")
		const planned = async (input: object) => {
			const result = await run("choose_dinners", { ...input, fromDate: FROM })
			const titles = dinners().map(([, title]) => title)
			await run("undo_run", { runId: result.ok ? result.runId : "" })
			return titles
		}
		expect(await planned({ dishKeys: [ratatouille] })).toEqual(["French ratatouille"])
		expect(await planned({})).toContain("Fish tacos")
		expect(await planned({ leaveOut: [tacos] })).not.toContain("Fish tacos")
	})

	test("one the agent brought that is on the plan keeps its evening, and a single new one says where it went", async () => {
		const { ctx, run, keysOf, dinners } = setup()
		connectAgent(ctx, { key: "claude", name: "Claude" })
		const two = await keysOf("Fish tacos", "French ratatouille")
		await run("choose_dinners", { dishKeys: two, fromDate: FROM })
		const [shakshuka] = await keysOf("Shakshuka")
		const added = { dishKeys: [shakshuka, ...two], fromDate: "2026-12-30" }
		const result = await run("choose_dinners", added)
		expect(result.ok && result.summary).toMatch(/^Added to .+ · Dinner$/)
		expect(dinners().map(([date, title]) => `${date} ${title}`)).toEqual([
			"2026-12-28 Fish tacos",
			"2026-12-29 French ratatouille",
			"2026-12-30 Shakshuka",
		])
	})

	test("what the agent already planned with them comes first, under its name", async () => {
		const { ctx, board, kitchen } = setup()
		connectAgent(ctx, { key: "claude", name: "Claude" })
		expect((await board()).slice(0, 2)).toMatchObject([
			{ title: "Fish tacos", plannedBy: { name: "Claude" } },
			{ title: "French ratatouille", plannedBy: { name: "Claude" } },
		])
		expect((await board()).filter((dish) => dish.title === "Fish tacos")).toHaveLength(1)
		expect(await kitchen()).toMatchObject({
			by: { name: "Claude" },
			guesses: [{ text: "Quick on weeknights" }, { text: "Mild for the kids" }],
		})
	})
})

describe("a dinner planned by hand", () => {
	test("says who can't eat it and what is in it, as the Plan reads it", async () => {
		const { fake, run } = setup()
		await run("set_up_kitchen", TABLE)
		const ingredients = [{ raw: "300 g prawns", name: "Prawns" }]
		const recipeId = fake.db.insert("recipes", { title: "Prawn curry", ingredients })
		const slot = { date: today(), mealType: "dinner", status: "accepted", recipeId }
		const call = { slot, actor: "user", expectAbsent: true, changeRunId: "r1", requestId: "r1" }
		await fake.client.mutation(api.mealSlots.replaceSlot, call as never)
		const from = { from: today(), days: 7 }
		const plan = await fake.client.query(api.mealSlots.listUpcomingCalendar, from as never)
		expect(JSON.stringify(upcomingCalendarSchema.parse(plan))).toContain(
			'"allergyClashes":[{"person":"Sam","allergy":"shellfish","ingredient":',
		)
	})
})

describe("choose_dinners", () => {
	test("puts on the list how much of everything to buy", async () => {
		const { fake, run, keysOf } = setup()
		await run("choose_dinners", { dishKeys: await keysOf("Garlic butter salmon"), fromDate: FROM })
		expect(fake.db.all("shoppingItems")).toMatchObject([
			{ name: "Salmon fillets", amount: 4 },
			{ name: "Butter", amount: 50, unit: "g" },
			{ name: "Garlic cloves", amount: 2 },
			{ name: "Lemon", amount: 1 },
		])
	})

	const FOUR = ["Shakshuka", "Fish tacos", "Red lentil curry", "Pizza margherita"]

	test("the first three become dinner with their groceries; all four say what they like", async () => {
		const { run, keysOf, dinners, groceries, kitchen } = setup()
		const result = await run("choose_dinners", { dishKeys: await keysOf(...FOUR), fromDate: FROM })
		expect(result).toMatchObject({ ok: true, runId: expect.any(String) })
		expect(dinners()).toEqual([
			["2026-12-28", "Shakshuka", "accepted"],
			["2026-12-29", "Fish tacos", "accepted"],
			["2026-12-30", "Red lentil curry", "accepted"],
		])
		expect(groceries()).toEqual(expect.arrayContaining(["Red lentils", "Avocados"]))
		expect(groceries()).not.toContain("Mozzarella")
		expect((await kitchen()).likes.map((like) => like.label)).toEqual([
			"Eggs for dinner",
			"Tacos",
			"Curries",
			"Pizza and pasta",
		])
	})

	test("an evening that has a dinner keeps it", async () => {
		const { fake, run, keysOf, dinners } = setup()
		fake.db.insert("mealSlots", { date: "2026-12-29", mealType: "dinner", status: "accepted" })
		await run("choose_dinners", { dishKeys: await keysOf(...FOUR.slice(0, 2)), fromDate: FROM })
		expect(dinners().map(([date]) => date)).toEqual(["2026-12-29", "2026-12-28", "2026-12-30"])
	})

	test("for one evening: that one or none, and it says so", async () => {
		const { fake, run, keysOf, dinners, kitchen } = setup()
		const have = async (title: string, fromDate: string) =>
			run("choose_dinners", { dishKeys: await keysOf(title), fromDate, oneEvening: true })
		fake.db.insert("mealSlots", { date: "2026-12-29", mealType: "dinner", status: "accepted" })
		expect(await have("Shakshuka", "2026-12-29")).toMatchObject({ ok: false })
		expect(dinners()).toHaveLength(1)
		expect((await kitchen()).likes).toEqual([])
		expect(await have("Shakshuka", "2026-12-30")).toMatchObject({ ok: true })
		expect(dinners().at(-1)).toEqual(["2026-12-30", "Shakshuka", "accepted"])
	})

	test("a dish keeps its key once it is saved, so the open page still knows it", async () => {
		const { run, keysOf, board } = setup()
		const [key] = await keysOf("Shakshuka")
		await run("choose_dinners", { dishKeys: [key], fromDate: FROM })
		expect((await board()).find((dish) => dish.title === "Shakshuka")?.key).toBe(key)
	})

	test("one Undo takes back the dinners, their groceries and what was learned", async () => {
		const { fake, run, keysOf, dinners, groceries, kitchen, board } = setup()
		const before = await board()
		const result = await run("choose_dinners", { dishKeys: await keysOf(...FOUR), fromDate: FROM })
		if (!result.ok || !result.runId) throw new Error("not planned")
		expect(await run("undo_run", { runId: result.runId })).toMatchObject({ ok: true })
		expect(dinners()).toEqual([])
		expect(groceries()).toEqual([])
		expect((await kitchen()).likes).toEqual([])
		expect(fake.db.all("recipes").filter((recipe) => !recipe.deletedAt)).toEqual([])
		expect(await board()).toEqual(before)
	})

	test("a lost answer is asked again under the same request, and plans once", async () => {
		const { fake, run, keysOf, dinners } = setup()
		fake.dropNextAnswer("kitchenDinners:choose")
		const dishKeys = await keysOf(...FOUR.slice(0, 3))
		expect(await run("choose_dinners", { dishKeys, fromDate: FROM })).toMatchObject({ ok: true })
		expect(dinners()).toHaveLength(3)
	})

	test("chosen for them: three suggestions, nothing learned, nothing on the list", async () => {
		const { run, dinners, groceries, kitchen } = setup()
		expect(await run("choose_dinners", { fromDate: FROM })).toMatchObject({ ok: true })
		expect(dinners().map(([, , status]) => status)).toEqual(["proposed", "proposed", "proposed"])
		expect(groceries()).toEqual([])
		expect((await kitchen()).likes).toEqual([])
	})

	test("chosen for them again: the week already has its three", async () => {
		const { run, keysOf, dinners } = setup()
		await run("choose_dinners", { dishKeys: await keysOf("Shakshuka"), fromDate: FROM })
		await run("choose_dinners", { fromDate: FROM })
		expect(dinners().map(([, , status]) => status)).toEqual(["accepted", "proposed", "proposed"])
		await run("choose_dinners", { fromDate: FROM })
		expect(dinners()).toHaveLength(3)
	})

	test("a dish somebody can't eat since the page was opened is refused", async () => {
		const { run, keysOf, dinners } = setup()
		const dishKeys = await keysOf("Shakshuka", "Fish tacos")
		await run("set_up_kitchen", { people: [{ name: "Ana", addFoods: ["Eggs"] }] })
		expect(await run("choose_dinners", { dishKeys, fromDate: FROM })).toMatchObject({
			ok: false,
			message: "These dishes have changed. Choose again.",
		})
		expect(dinners()).toEqual([])
	})

	test("a dish that is gone plans nothing", async () => {
		const { run, dinners, keysOf } = setup()
		const dishKeys = [...(await keysOf("Shakshuka")), "catalogEntries_404"]
		expect(await run("choose_dinners", { dishKeys, fromDate: FROM })).toMatchObject({ ok: false })
		expect(dinners()).toEqual([])
	})
})

describe("change_person", () => {
	test("a new name goes into the notes with everything that was said about them", async () => {
		const { run, kitchen, note } = setup()
		await run("set_up_kitchen", TABLE)
		const mia = (await kitchen()).people[2]
		const change = { key: mia?.key, name: "Mimi", picture: "face-8" }
		expect(await run("change_person", change)).toMatchObject({ ok: true })
		expect((await kitchen()).people[2]).toEqual({ ...mia, name: "Mimi", picture: "face-8" })
		expect(note("people")).toContain("## Mimi")
		expect(note("safety")).toContain("- Mimi: no nuts")
	})

	test("no foods left is an answer; a rule in somebody's own words stays", async () => {
		const { fake, run, kitchen, note } = setup()
		await run("set_up_kitchen", TABLE)
		const safety = fake.db.all("contextDocs").find((doc) => doc.kind === "safety")
		fake.db.patch(String(safety?._id), { content: `${safety?.content}\n- Mia: nuts only cooked` })
		const mia = (await kitchen()).people[2]
		expect(mia?.rules).toEqual(["Nuts only cooked"])
		await run("change_person", { key: mia?.key, removeFoods: ["Nuts", "Kiwi"] })
		expect((await kitchen()).people[2]).toMatchObject({ cantEat: [], rules: ["Nuts only cooked"] })
		expect(note("safety")).toBe("- Sam: no shellfish\n- Mia: nuts only cooked")
	})

	test("a rule in somebody's own words goes when it is named, only theirs, and Undo brings it back", async () => {
		const { run, kitchen, note, write } = setup()
		await run("set_up_kitchen", TABLE)
		const theirs = "\n- Mia: nuts (severe)\n- Mia: eggs only baked"
		const before = `${note("safety")}\n- Sam: eggs only baked${theirs}`
		write("safety", before)
		const mia = (await kitchen()).people[2]
		expect(mia).toMatchObject({ rules: ["Nuts (severe)", "Eggs only baked"] })
		// "Nuts" is a food and no rule: it only goes with the foods.
		const removeRules = ["Eggs only baked", "Nuts", "Something else"]
		const result = await run("change_person", { key: mia?.key, name: "Mimi", removeRules })
		expect((await kitchen()).people).toMatchObject([
			{ rules: [] },
			{ rules: ["Eggs only baked"] },
			{ name: "Mimi", cantEat: mia?.cantEat, rules: ["Nuts (severe)"] },
		])
		await run("undo_run", { runId: result.ok ? result.runId : "" })
		expect(note("safety")).toBe(before)
	})

	test("the rules nobody can look for in a recipe are named with whose they are", async () => {
		const { run, kitchen, write } = setup()
		await run("set_up_kitchen", TABLE)
		write("safety", "- Sam: no shellfish\n- Mia: eggs only baked\n- Everyone: careful with nuts")
		expect((await kitchen()).notLookedFor).toEqual([
			{ who: "Everyone", what: "Careful with nuts" },
			{ who: "Mia", what: "Eggs only baked" },
		])
	})

	test("a name that begins like another's is somebody else", async () => {
		const { ctx, run, kitchen, table, note } = setup()
		const people = [
			{ name: "Sam", cantEat: ["nuts"] },
			{ name: "Samantha", cantEat: ["milk"] },
		]
		setUp(ctx, { people })
		await run("change_person", { key: (await kitchen()).people[1]?.key, name: "Tim" })
		expect(await table()).toEqual(["Ana", "Tim, Nuts", "Samantha, Milk"])
		expect(note("people")).toBe("## Ana\n\n## Tim\n\n## Samantha")
	})

	test("a food said after the dinners were planned warns on the Plan, and one Undo takes it back", async () => {
		const { fake, run, keysOf, kitchen } = setup()
		await run("set_up_kitchen", TABLE)
		const dishKeys = await keysOf("Fish tacos", "Red lentil curry")
		await run("choose_dinners", { dishKeys, fromDate: today() })
		const clashes = () =>
			fake.db
				.all("mealSlots")
				.flatMap((slot) => slot.dishes as Array<{ allergyClashes?: unknown[] }>)
				.map((dish) => dish.allergyClashes ?? [])
		expect(clashes()).toEqual([[], []])
		const key = (await kitchen()).people[2]?.key
		const result = await run("change_person", { key, addFoods: ["Fish"] })
		const clash = { person: "Mia", allergy: "fish", ingredient: "500 g white fish" }
		expect(clashes()).toEqual([[clash], []])
		await run("undo_run", { runId: result.ok ? result.runId : "" })
		expect(clashes()).toEqual([[], []])
	})

	test("two people can't share a name", async () => {
		const { run, kitchen } = setup()
		await run("set_up_kitchen", TABLE)
		const { people } = await kitchen()
		const result = await run("change_person", { key: people[2]?.key, name: "sam" })
		expect(result).toMatchObject({ ok: false, message: "There is already a sam here." })
	})
})

describe("remove_person", () => {
	const people = ["Ana", "Leo", "Mia"].map((name) => ({ name }))
	const seated = async () => {
		const all = setup()
		await all.run("set_up_kitchen", { people })
		all.write("safety", "- Leo: no nuts\n- Leo: eggs only baked\n- Mia: no fish")
		const keyOf = async (name: string) =>
			(await all.kitchen()).people.find((person) => person.name === name)?.key
		return { ...all, keyOf }
	}

	test("they leave with all that is known about them, and one Undo brings all of it back", async () => {
		const { run, table, keyOf, note } = await seated()
		const gone = await run("remove_person", { key: await keyOf("Leo") })
		expect(gone).toMatchObject({ ok: true, summary: "Leo removed" })
		expect(await table()).toEqual(["Ana", "Mia, Fish"])
		expect(note("safety")).toBe("- Mia: no fish")
		await run("undo_run", { runId: gone.ok ? gone.runId : "" })
		expect(await table()).toEqual(["Ana", "Leo, Nuts, Eggs only baked", "Mia, Fish"])
	})

	test("only the last thing said can be undone: what was said after it is never written over", async () => {
		const { run, table, keyOf, note } = await seated()
		const leo = await run("remove_person", { key: await keyOf("Leo") })
		const mia = await run("change_person", { key: await keyOf("Mia"), addFoods: ["Milk"] })
		const undo = (gone: ActionResult) =>
			run("undo_run", { runId: (gone.ok && gone.runId) || "none" })
		expect(await undo(leo)).toMatchObject({
			ok: false,
			message: "Something was changed after that, so it can't be undone.",
		})
		expect(note("safety")).toBe("- Mia: no fish\n- Mia: no milk")
		expect(await undo(mia)).toMatchObject({ ok: true })
		expect(await undo(leo)).toMatchObject({ ok: true })
		expect(await table()).toEqual(["Ana", "Leo, Nuts, Eggs only baked", "Mia, Fish"])
	})

	test("what an agent only assumed about them goes and comes back with them", async () => {
		const { ctx, run, kitchen } = setup()
		setUp(ctx, { people: [...people], assumed: [{ who: "Leo", food: "shellfish" }] })
		const key = (await kitchen()).people[1]?.key
		const gone = await run("remove_person", { key })
		expect((await kitchen()).assumedAllergies).toEqual([])
		await run("undo_run", { runId: (gone.ok && gone.runId) || "none" })
		expect((await kitchen()).assumedAllergies).toEqual([{ who: "Leo", what: "no shellfish" }])
	})

	test("asked for twice because the answer got lost, it is one removal, with one Undo", async () => {
		const { fake, run, table, keyOf } = await seated()
		fake.dropNextAnswer("kitchen:setUp")
		const gone = await run("remove_person", { key: await keyOf("Leo") })
		expect(await table()).toEqual(["Ana", "Mia, Fish"])
		await run("undo_run", { runId: (gone.ok && gone.runId) || "none" })
		expect(await table()).toEqual(["Ana", "Leo, Nuts, Eggs only baked", "Mia, Fish"])
	})

	test("nobody is asked about allergies by it; twice is once, and never yourself", async () => {
		const { run, table, keyOf, kitchen } = await seated()
		const key = await keyOf("Leo")
		await run("remove_person", { key })
		expect(await run("remove_person", { key })).toMatchObject({ ok: true })
		expect((await kitchen()).state).toBe("started")
		expect(await run("remove_person", { key: await keyOf("Ana") })).toMatchObject({
			ok: false,
			message: "You can't remove yourself.",
		})
		expect(await table()).toEqual(["Ana", "Mia, Fish"])
	})
})

test("change_person: what nobody could eat is fine for one of them, and stands with the others", async () => {
	const { run, write, note, kitchen } = setup()
	await run("set_up_kitchen", { people: [{ name: "Ana" }, { name: "Leo" }, { name: "Mia" }] })
	write("safety", "- Household: no pork")
	const leo = (await kitchen()).people[1]
	expect(await run("change_person", { key: leo?.key, removeFoods: ["Pork"] })).toMatchObject({
		ok: true,
	})
	expect(note("safety")).toBe("- Ana: no pork\n- Mia: no pork")
})

test("keep_habit: a wrong guess goes, and comes back when it was right after all", async () => {
	const { ctx, run, kitchen } = setup()
	connectAgent(ctx, { key: "claude", name: "Claude" })
	const [quick] = (await kitchen()).guesses
	expect(await run("keep_habit", { key: quick?.key, keep: false })).toMatchObject({ ok: true })
	expect((await kitchen()).guesses.map((guess) => guess.text)).toEqual(["Mild for the kids"])
	await run("keep_habit", { key: quick?.key, keep: true })
	expect((await kitchen()).guesses).toHaveLength(2)
})

describe("add_tastes", () => {
	test("anything in their own words, once, and taken back as a whole", async () => {
		const { run, kitchen } = setup()
		const added = await run("add_tastes", {
			likes: ["Sushi", "Big salads"],
			dislikes: ["Mushrooms"],
		})
		expect(added).toMatchObject({ ok: true })
		const labels = async () => {
			const { likes, dislikes } = await kitchen()
			return [likes.map((like) => like.label), dislikes.map((dislike) => dislike.label)]
		}
		expect(await labels()).toEqual([["Sushi", "Big salads"], ["Mushrooms"]])
		await run("add_tastes", { likes: ["sushi", "No olives"] })
		expect(await labels()).toEqual([
			["Sushi", "Big salads"],
			["Mushrooms", "No olives"],
		])
		// The other way round after all: the newest word counts.
		await run("add_tastes", { dislikes: ["Big salads"] })
		expect(await labels()).toEqual([["Sushi"], ["Big salads", "Mushrooms", "No olives"]])
		if (added.ok) await run("undo_run", { runId: added.runId })
		expect(await labels()).toEqual([[], ["No olives"]])
	})

	test("an agent's guess that is typed too is a guess no longer", async () => {
		const { ctx, run, kitchen } = setup()
		connectAgent(ctx, { key: "claude", name: "Claude" })
		await run("add_tastes", { likes: ["mild for the kids"] })
		expect((await kitchen()).guesses.map((guess) => guess.text)).toEqual(["Quick on weeknights"])
		expect((await kitchen()).likes.map((like) => like.label)).toContain("Mild for the kids")
	})

	test.each(["Nut allergy", "Lactose intolerant", "We can't eat nuts", "gluten-free pasta"])(
		"%s is no taste: refused, and said where it goes",
		async (text) => {
			const { run, kitchen } = setup()
			expect(await run("add_tastes", { likes: ["Sushi", text] })).toMatchObject({
				ok: false,
				message: `"${text}" sounds like something someone can't eat. Add it there instead.`,
			})
			expect((await kitchen()).likes).toEqual([])
		},
	)

	test("nothing to add is no answer", async () => {
		expect(await setup().run("add_tastes", {})).toMatchObject({ ok: false })
	})

	test("without a dish chosen, Buna's suggestions follow them", async () => {
		const { run, dinners } = setup()
		await run("add_tastes", { likes: ["Borscht"], dislikes: ["Tacos"] })
		await run("choose_dinners", { fromDate: "2026-07-06" })
		const titles = dinners().map(([, title]) => title)
		expect(titles[0]).toBe("Beetroot borscht")
		expect(titles).not.toContain("Fish tacos")
	})
})

describe("skip_onboarding", () => {
	test("leaves an answer, so the first session is over, and plans nothing", async () => {
		const { fake, run, state, dinners } = setup()
		expect(await state()).toMatchObject({ isFirstSession: true, quickSet: null })
		expect(await run("skip_onboarding")).toMatchObject({ ok: true })
		expect(await state()).toMatchObject({ isFirstSession: false, quickSet: { skipped: true } })
		// What is in the cookbook then can be cooked.
		const steps = fake.db.all("recipes").map((recipe) => (recipe.steps as unknown[]).length)
		expect(steps).toEqual([3, 3, 3])
		expect(dinners()).toEqual([])
	})

	test("a refusal is told, and nothing is written", async () => {
		const { fake, run, state } = setup()
		fake.failNext("agent/onboarding:submitStructuredTurn", fakeDomainError("busy", "Try again."))
		expect(await run("skip_onboarding")).toMatchObject({ ok: false, message: "Try again." })
		expect(await state()).toMatchObject({ isFirstSession: true })
	})
})
