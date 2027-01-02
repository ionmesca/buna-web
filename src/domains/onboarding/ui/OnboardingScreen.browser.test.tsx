// Onboarding in Chromium on the fake backend: the first evening of somebody who just signed up, both
// ways round (their own agent, or Buna's two questions), up to three dinners on the Plan; the ways back
// and out; what happens when a write or a copy fails; and that a small phone holds all of it.
import "../../../design-system/styles/app.css"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { page, userEvent } from "vitest/browser"
import { type FakeBackend, fakeDomainError } from "@/backend/fake"
import { setUp } from "@/backend/fake/handlers/kitchen"
import { setCantEat } from "@/backend/fake/handlers/kitchen-foods"
import { connectAgent } from "../../../../fixtures/household/first-kitchen"
import { CLAUDE, mount, OWN, type Setup, sits } from "../../../../fixtures/household/first-session"

let copied: string[] = []
let opened: string[] = []
beforeEach(async () => {
	copied = []
	opened = []
	vi.spyOn(navigator.clipboard, "writeText").mockImplementation(async (text) => {
		copied.push(text)
	})
	vi.spyOn(window, "open").mockImplementation((url) => {
		opened.push(String(url))
		return null
	})
	await page.viewport(390, 844)
})

describe("planning with their own agent", () => {
	test("one message out, the kitchen fills in, dishes chosen, a person put right, the Plan", async () => {
		const { screen, store, exits, button, titled, agentSetsUp, dinners, fake } = await mount()
		await titled("Who plans with you?")
		await button("Claude").click()
		await titled("Send this to Claude")
		await button("Copy and open Claude").click()
		await expect.element(screen.getByRole("status")).toHaveTextContent("Copied. Paste it and send")
		expect(copied[0]).toMatch(/^Connect Buna.*\/mcp/)
		expect(opened).toEqual(["https://claude.ai/new"])
		// A browser that opens nothing after a copy, or a closed tab: a plain link, copied again.
		const link = screen.getByRole("link", { name: "Open Claude" })
		await expect.element(link).toHaveAttribute("href", "https://claude.ai/new")
		await expect.element(link).toHaveAttribute("target", "_blank")

		agentSetsUp()
		await titled("Claude is in")
		await expect.element(screen.getByText("No shellfish")).toBeVisible()
		await button("Choose what you like").click()

		await titled("What would you all eat?")
		// Planned with Claude before: here already, and chosen.
		await expect.element(button(/^Fish tacos/)).toHaveAttribute("aria-pressed", "true")
		await expect.element(screen.getByText("You planned it").first()).toBeVisible()
		await button(/^Shakshuka/).click()
		await button("Plan with these").click()

		await titled("Your kitchen")
		await expect.poll(dinners).toEqual(["Fish tacos", "French ratatouille", "Shakshuka"])
		await expect.element(button("Tacos")).toBeVisible()
		await button("Quick on weeknights").click()
		await expect.element(button("Quick on weeknights")).toHaveAttribute("aria-pressed", "false")

		await button(/^Leo/).click()
		await screen.getByRole("textbox", { name: "Name" }).fill("Leonie")
		await userEvent.keyboard("{Escape}")
		await expect.element(button(/^Leonie/)).toBeVisible()
		await expect.poll(() => fake.db.all("kitchenPeople").map((p) => p.name)).toContain("Leonie")

		await button("See your plan").click()
		await expect.poll(() => exits).toEqual(["/plan"])
		// Dinners are an answer: nothing is written down as skipped.
		expect(fake.db.all("agentOnboardingProfiles")).toEqual([])
		expect(store.get().doneAt).not.toBeNull()
	})

	test("connected, and nothing else said: Buna asks its two questions, up to the dinners", async () => {
		const { screen, button, titled, steps, dinners, safety, meanwhile, connects } = await mount({
			step: "connect",
			draft: { agent: "claude", sent: true },
		})
		await titled("Send this to Claude")
		meanwhile(() => connects())
		await titled("Claude is in")
		await button("Next").click()
		await titled("Who eats with you?")
		await button("Back").click()
		await titled("Claude is in")
		await button("Next").click()
		await screen.getByRole("textbox").fill("Leo")
		await button("Next").click()
		await titled("Is there anything someone can't eat?")
		await button(/^Leo/).click()
		await button("Shellfish").click()
		await button("Back").click()
		await titled("Who eats with you?")
		await button("Next").click()
		await button("Next").click()
		await titled("What would you all eat?")
		await button("Choose for me").click()
		await titled("Your kitchen")
		expect(safety()).toBe("- Leo: no shellfish")
		expect(dinners()).toHaveLength(3)
		expect(steps).not.toContain("who")
	})

	test("another one connected than they picked: it is called by its name, also on the way back", async () => {
		const { button, titled, store, meanwhile, connects } = await mount()
		await button("Claude").click()
		await titled("Send this to Claude")
		await expect.poll(() => store.get().connections).toEqual([])
		meanwhile(() => connects({ onThisComputer: true }))
		await titled("Claude Code is in")
		await button("Next").click()
		await titled("Who eats with you?")
		await button("Back").click()
		await titled("Claude Code is in")
		// Picked afresh, it was there before.
		await button("Back").click()
		await button("Claude").click()
		await titled("Send this to Claude")
	})

	test("an agent that connects first and sets the kitchen up after: the page shows what it knows", async () => {
		const { screen, button, titled, meanwhile, connects, agentSetsUp } = await mount({
			step: "connect",
			draft: { agent: "claude", sent: true },
		})
		await titled("Send this to Claude")
		meanwhile(() => connects())
		await expect
			.element(screen.getByText("Two quick questions, then your first dinners"))
			.toBeVisible()
		agentSetsUp()
		await expect.element(screen.getByText("No shellfish")).toBeVisible()
		await titled("Claude is in")
		await button("Choose what you like").click()
		await titled("What would you all eat?")
	})

	test("set up from the agent's own chat, the way in is the dishes", async () => {
		const seed = (fake: FakeBackend) => connectAgent({ db: fake.db, now: Date.now }, CLAUDE)
		const { titled, steps, button } = await mount({ seed })
		await titled("What would you all eat?")
		expect(steps).toEqual(["who", "choose"])
		expect(button("Back").query()).toBeNull()
	})

	test("an agent that hasn't asked about allergies: Buna does, with what is known already", async () => {
		const { ctx, meanwhile, screen, button, titled, safety, steps, fake } = await mount({
			step: "connect",
			draft: { agent: "claude", sent: true },
		})
		await titled("Send this to Claude")
		const people = [{ name: "Ana" }, { name: "Chris" }, { name: "Leo", cantEat: ["shellfish"] }]
		meanwhile(() => setUp(ctx, { people, by: CLAUDE, askedCantEat: false }))
		await titled("Claude is in")
		await button("Next").click()

		await titled("Is there anything someone can't eat?")
		await button(/^Leo/).click()
		await expect.element(button("Shellfish")).toHaveAttribute("aria-pressed", "true")
		await button(/^Chris/).click()
		await button("Milk").click()
		// It learned something in its chat while this page was open.
		meanwhile(() => setUp(ctx, { people: [...people, { name: "Mia", cantEat: ["nuts"] }] }))
		await expect.element(screen.getByText("No nuts")).toBeVisible()
		await button("Next").click()

		await titled("What would you all eat?")
		// Whichever of the two was saved first.
		const saved = String(safety()).split("\n").sort()
		expect(saved).toEqual(["- Chris: no milk", "- Leo: no shellfish", "- Mia: no nuts"])
		expect(fake.db.all("kitchenSetups")[0]?.by).toEqual(CLAUDE)
		expect(steps).toEqual(["connect", "food", "choose"])
	})

	test("an allergy it only assumed is asked, and nobody goes on without an answer", async () => {
		const { ctx, meanwhile, screen, button, titled, safety } = await mount({
			step: "connect",
			draft: { agent: "claude", sent: true },
		})
		const people = [{ name: "Ana" }, { name: "Leo" }, { name: "Mia", cantEat: ["nuts"] }]
		const assumed = [
			{ who: "Leo", food: "shellfish" },
			{ who: "Leo", food: "milk" },
			{ who: "Household", food: "nuts" },
		]
		meanwhile(() => setUp(ctx, { people, by: CLAUDE, assumed }))
		await titled("Claude is in")
		await expect.element(screen.getByText("No nuts")).toBeVisible()
		expect(screen.getByText("No shellfish").query()).toBeNull()
		await button("Next").click()

		await titled("Is there anything someone can't eat?")
		const ask = (name: string) => screen.getByRole("group", { name })
		await expect.element(button("Next")).toBeDisabled()
		await ask("Can Leo eat shellfish?").getByRole("button", { name: "No" }).click()
		await expect.element(screen.getByText("No shellfish")).toBeVisible()
		await ask("Can Leo eat milk?").getByRole("button", { name: "Yes" }).click()
		// "Everyone can" takes nothing from the one who can't.
		await ask("Can everyone eat nuts?").getByRole("button", { name: "Yes" }).click()
		await button("Next").click()
		await titled("What would you all eat?")
		expect(safety()).toBe("- Mia: no nuts\n- Leo: no shellfish")
	})

	test("a dinner it planned that somebody can't eat isn't chosen by itself, nor one that was taken off", async () => {
		const seed = ({ db }: FakeBackend) => {
			const ctx = { db, now: Date.now }
			connectAgent(ctx, CLAUDE)
			setCantEat(ctx, "run", "Leo", ["fish"])
		}
		const { ctx, meanwhile, screen, button, titled, dinners } = await mount({
			step: "choose",
			seed,
		})
		const tacos = button(/^Fish tacos/)
		await expect.element(tacos).toHaveAttribute("aria-pressed", "false")
		await expect.element(tacos).toMatchTextContent("Leo: fish")
		const ratatouille = button(/^French ratatouille/)
		await expect.element(ratatouille).toHaveAttribute("aria-pressed", "true")
		await button("Choose for me").click()
		await titled("Your kitchen")
		expect(dinners()).toHaveLength(3)
		expect(dinners()).not.toContain("Fish tacos")
		expect(dinners()).toContain("French ratatouille")

		// Turned down, it stays so, whatever becomes of the allergy.
		await button("Back").click()
		meanwhile(() => setCantEat(ctx, "run", "Leo", []))
		await expect.element(tacos).not.toMatchTextContent("Leo: fish")
		await expect.element(tacos).toHaveAttribute("aria-pressed", "false")
		meanwhile(() => setCantEat(ctx, "run", "Leo", ["fish"]))
		await expect.element(tacos).toMatchTextContent("Leo: fish")
		await ratatouille.click()
		await button("Choose for me").click()
		await titled("Your kitchen")
		await expect.poll(dinners).toHaveLength(3)
		expect(dinners()).not.toContain("French ratatouille")
		// Somebody else may want them after all: chosen, it is planned.
		await button("Back").click()
		await tacos.click()
		await button("Plan with these").click()
		await titled("Your kitchen")
		expect(dinners()).toEqual(["Fish tacos"])
		await expect.element(screen.getByText("No fish")).toBeVisible()
	})

	test("another agent picked than the one that set it up: its own message, until it is in", async () => {
		const seed = (fake: FakeBackend) => connectAgent({ db: fake.db, now: Date.now }, CLAUDE)
		const { titled, button, steps } = await mount({
			step: "choose",
			seed,
			draft: { agent: "claude" },
		})
		await button("Back").click()
		await titled("Claude is in")
		await button("Back").click()
		await button(/^ChatGPT/).click()
		await titled("Send this to ChatGPT")
		expect(steps).toEqual(["choose", "connect", "who", "connect"])
	})

	test("one that lives in its own app is copied to, not opened; the clicks are there too", async () => {
		const { screen, button, titled } = await mount()
		await button("I use another one").click()
		await button("Dot").click()
		await titled("Send this to Dot")
		await button("Copy the message").click()
		await expect.poll(() => copied).toHaveLength(1)
		expect(opened).toEqual([])
		await button("Do it by hand").click()
		await expect.element(screen.getByRole("heading", { name: "Connect Dot" })).toBeVisible()
	})

	test("a browser that refuses to copy says so, and opens nothing", async () => {
		vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("denied"))
		vi.spyOn(document, "execCommand").mockReturnValue(false)
		const { screen, button } = await mount({ step: "connect", draft: { agent: "claude" } })
		await button("Copy and open Claude").click()
		await expect
			.element(screen.getByRole("alert"))
			.toHaveTextContent("Couldn't copy. Do it by hand instead.")
		expect(opened).toEqual([])
	})
})

describe("planning with Buna's own", () => {
	test("two questions; a typed allergy counts without Add; chosen for them", async () => {
		const { screen, button, titled, dinners, safety, kitchen } = await mount()
		await button(/^Buna's own/).click()
		await titled("Who eats with you?")
		await expect.element(button("Just me")).toBeVisible()
		await screen.getByRole("textbox").fill("my husband and our two kids")
		await expect.element(screen.getByText("Kid 2")).toBeVisible()
		await screen.getByRole("textbox").fill("Sam and Mia")
		await expect.element(screen.getByText("Mia", { exact: true })).toBeVisible()
		await button("Next").click()

		await titled("Is there anything someone can't eat?")
		await expect.element(button("Everyone")).toHaveAttribute("aria-pressed", "true")
		await button("Nuts").click()
		await button(/^Mia/).click()
		await button("Something else").click()
		await screen.getByRole("textbox", { name: "Something else" }).fill("sesame")
		await button("Add").click()
		await expect.element(button("Something else")).toHaveFocus()
		// Everyone's food is hers too, and shows on her chips.
		await expect.element(button("Nuts")).toHaveAttribute("aria-pressed", "true")
		await button("Something else").click()
		await screen.getByRole("textbox", { name: "Something else" }).fill("kiwi")
		await button("Next").click()

		await titled("What would you all eat?")
		expect(safety()).toBe(
			"- Ana: no nuts\n- Sam: no nuts\n- Mia: no nuts\n- Mia: no sesame\n- Mia: no kiwi",
		)
		await button("Choose for me").click()
		await titled("Your kitchen")
		expect(dinners()).toHaveLength(3)
		await expect.element(screen.getByText("No kiwi")).toBeVisible()
		// Nothing was chosen, so nothing was learned.
		expect(kitchen().likes).toEqual([])
	})

	test("choosing again after going back replaces the dinners", async () => {
		const { button, titled, dinners } = await mount({
			step: "food",
			draft: OWN,
			seed: sits(),
		})
		await button("Nothing").click()
		await titled("What would you all eat?")
		await button(/^Shakshuka/).click()
		await button("Plan with these").click()
		await titled("Your kitchen")
		await button("Back").click()
		await button(/^Shakshuka/).click()
		await button(/^Beetroot borscht/).click()
		await button("Plan with these").click()
		await titled("Your kitchen")
		expect(dinners()).toEqual(["Beetroot borscht"])
	})

	test("other dishes replace the dinners without a word: an Undo there would double them", async () => {
		const { button, titled, dinners, told } = await mount({ step: "choose", draft: OWN })
		await button(/^Shakshuka/).click()
		await button("Plan with these").click()
		await titled("Your kitchen")
		await button("Back").click()
		await button(/^Beetroot borscht/).click()
		await button("Plan with these").click()
		await titled("Your kitchen")
		expect(dinners()).toEqual(["Shakshuka", "Beetroot borscht"])
		expect(told).toEqual([])
	})

	test("back after the Plan, the same dishes replace the dinners instead of doubling them", async () => {
		const { button, titled, dinners, store } = await mount({ step: "choose", draft: OWN })
		await button(/^Shakshuka/).click()
		await button("Plan with these").click()
		await titled("Your kitchen")
		store.finish()
		await button("Back").click()
		await expect.element(button(/^Shakshuka/)).toHaveAttribute("aria-pressed", "true")
		await button("Plan with these").click()
		await titled("Your kitchen")
		expect(dinners()).toEqual(["Shakshuka"])
	})

	test("dinners somebody changed on the Plan can't be taken back: they stay, and there is a way on", async () => {
		const { fake, button, titled, dinners } = await mount({ step: "choose", draft: OWN })
		await button(/^Shakshuka/).click()
		await button("Plan with these").click()
		await titled("Your kitchen")
		await button("Back").click()
		await button(/^Beetroot borscht/).click()
		fake.failNext("changeLog:undoRunPublic", fakeDomainError("undo_conflict", "Changed since."))
		await button("Plan with these").click()
		await titled("Your kitchen")
		expect(dinners()).toEqual(expect.arrayContaining(["Shakshuka", "Beetroot borscht"]))
	})

	test("dinners whose answer got lost are planned once, whatever is chosen next", async () => {
		const { fake, screen, button, titled, dinners } = await mount({ step: "choose", draft: OWN })
		await button(/^Shakshuka/).click()
		// The runner asks once more by itself; both answers are lost.
		fake.dropNextAnswer("kitchenDinners:choose")
		fake.dropNextAnswer("kitchenDinners:choose")
		await button("Plan with these").click()
		await expect.element(screen.getByRole("alert")).toBeVisible()
		await expect.element(button("Skip for now")).toBeVisible()
		await button(/^Beetroot borscht/).click()
		await button("Plan with these").click()
		await titled("Your kitchen")
		expect(dinners()).toEqual(["Shakshuka", "Beetroot borscht"])
	})

	test("an allergy remembered on the last page: the dishes without it, and the dinner replaced", async () => {
		const { screen, button, titled, dinners, safety } = await mount({
			step: "choose",
			draft: OWN,
			seed: ({ db }) =>
				setUp({ db, now: Date.now }, { people: [{ name: "Ana", addFoods: [] }], gone: [] }),
		})
		await button(/^Fish tacos/).click()
		await button(/^Shakshuka/).click()
		await button("Plan with these").click()
		await titled("Your kitchen")
		await button(/^Ana/).click()
		await button("Fish").click()
		await userEvent.keyboard("{Escape}")
		await expect.element(screen.getByText("No fish")).toBeVisible()
		await button("Back").click()
		await expect.element(button(/^Shakshuka/)).toHaveAttribute("aria-pressed", "true")
		expect(button(/^Fish tacos/).query()).toBeNull()
		await button("Plan with these").click()
		await titled("Your kitchen")
		expect(safety()).toBe("- Ana: no fish")
		expect(dinners()).toEqual(["Shakshuka"])
	})

	test("another allergy said on the way back: what Buna chose is chosen again without it", async () => {
		const { button, titled, dinners } = await mount({
			step: "food",
			draft: OWN,
			seed: sits("Sam"),
		})
		await button("Nothing").click()
		await button("Choose for me").click()
		await titled("Your kitchen")
		const before = dinners()
		expect(before).toContain("Fish tacos")
		await button("Back").click()
		await button("Back").click()
		await button("Fish").click()
		await button("Next").click()
		await button("Choose for me").click()
		await titled("Your kitchen")
		expect(dinners()).toHaveLength(3)
		expect(dinners()).not.toContain("Fish tacos")
	})

	test("an allergy an agent learned meanwhile counts for what Buna chose before", async () => {
		const { ctx, meanwhile, button, titled, dinners } = await mount({
			step: "choose",
			draft: OWN,
			seed: (fake) => connectAgent({ db: fake.db, now: Date.now }, CLAUDE),
		})
		const only = button(/^Fish tacos/)
		await expect.element(only).toBeVisible()
		await button("Choose for me").click()
		await titled("Your kitchen")
		const before = dinners()
		expect(before).toContain("Fish tacos")
		await button("Back").click()
		await button("Choose for me").click()
		await titled("Your kitchen")
		// Nothing has changed: the same dinners stay.
		expect(dinners()).toEqual(before)
		await button("Back").click()
		meanwhile(() => setCantEat(ctx, "run", "Mia", ["fish"]))
		await expect.element(only).toMatchTextContent("Mia: fish")
		await button("Choose for me").click()
		await titled("Your kitchen")
		await expect.poll(dinners).toHaveLength(3)
		expect(dinners()).not.toContain("Fish tacos")
	})
})

describe("what they like that isn't on the page", () => {
	const field = (within: Awaited<ReturnType<typeof mount>>["screen"], section: string) =>
		within.getByRole("region", { name: section })

	test("typed under the dishes: Buna chooses by it, and chooses again after another one", async () => {
		const { screen, button, titled, dinners, kitchen } = await mount({ step: "choose", draft: OWN })
		await expect.element(button(/^Beetroot borscht/)).toBeVisible()
		await button("Something else").click()
		await userEvent.keyboard("borscht{Enter}")
		await expect.element(button("Borscht")).toHaveAttribute("aria-pressed", "true")
		await expect.element(button("Something else")).toHaveFocus()
		// No dish was tapped, and still there is a way on.
		await button("Choose for me").click()
		await titled("Your kitchen")
		expect(dinners()[0]).toBe("Beetroot borscht")
		await expect.element(field(screen, "You like").getByText("Borscht")).toBeVisible()

		await button("Back").click()
		await titled("What would you all eat?")
		await button("Something else").click()
		await userEvent.keyboard("shakshuka")
		// Not added with a press: leaving the field counts too.
		await screen.getByRole("heading", { level: 1 }).click()
		await expect.poll(kitchen).toEqual({ likes: ["Borscht", "Shakshuka"], dislikes: [] })
		await button("Choose for me").click()
		await titled("Your kitchen")
		await expect.poll(dinners).toHaveLength(3)
		expect(dinners()).toEqual(expect.arrayContaining(["Beetroot borscht", "Shakshuka"]))
	})

	test("pressed twice while the last word is saved, it plans once", async () => {
		const { fake, button, titled, dinners } = await mount({ step: "choose", draft: OWN })
		await button(/^Shakshuka/).click()
		await button("Something else").click()
		await userEvent.keyboard("sushi")
		const press = button("Plan with these").element() as HTMLButtonElement
		press.click()
		press.click()
		await titled("Your kitchen")
		await fake.settle()
		expect(dinners()).toEqual(["Shakshuka"])
	})

	test("typed on the last page, both ways; going on without Add loses nothing", async () => {
		const { screen, button, exits, kitchen } = await mount({ step: "kitchen", draft: OWN })
		const likes = field(screen, "You like")
		await likes.getByRole("button", { name: "Add" }).click()
		await likes.getByRole("textbox").fill("sushi, big salads")
		await likes.getByRole("button", { name: "Add" }).click()
		await expect.element(likes.getByRole("button", { name: "Big salads" })).toBeVisible()
		const dislikes = field(screen, "You don't like")
		await dislikes.getByRole("button", { name: "Add" }).click()
		await dislikes.getByRole("textbox").fill("mushrooms")
		await button("See your plan").click()
		await expect.poll(() => exits).toEqual(["/plan"])
		await expect.poll(kitchen).toEqual({ likes: ["Sushi", "Big salads"], dislikes: ["Mushrooms"] })
	})

	test("an allergy typed there is turned away, said at the field, and nobody goes on past it", async () => {
		const { screen, button, titled, exits, kitchen } = await mount({ step: "kitchen", draft: OWN })
		const likes = field(screen, "You like")
		await likes.getByRole("button", { name: "Add" }).click()
		await likes.getByRole("textbox").fill("nut allergy")
		await button("See your plan").click()
		await expect
			.element(likes.getByRole("alert"))
			.toHaveTextContent(
				`"Nut allergy" sounds like something someone can't eat. Add it there instead.`,
			)
		await expect.element(likes.getByRole("textbox")).toHaveValue("nut allergy")
		await titled("Your kitchen")
		expect(exits).toEqual([])
		expect(kitchen()).toEqual({ likes: [], dislikes: [] })
		// It was said: now they may.
		await likes.getByRole("textbox").fill("")
		await button("See your plan").click()
		await expect.poll(() => exits).toEqual(["/plan"])
	})
})

describe("one person's sheet", () => {
	const open = async () => {
		const seed = (fake: FakeBackend) => connectAgent({ db: fake.db, now: Date.now }, CLAUDE)
		const mounted = await mount({ seed, step: "kitchen" })
		await mounted.button(/^Leo/).click()
		await expect.element(mounted.screen.getByRole("textbox", { name: "Name" })).toBeVisible()
		return mounted
	}

	test("looked at and closed, it changes nothing an agent added meanwhile", async () => {
		const { ctx, meanwhile, button, screen, safety } = await open()
		meanwhile(() => setCantEat(ctx, "run", "Leo", ["shellfish", "nuts"]))
		await expect.element(button("Nuts")).toHaveAttribute("aria-pressed", "true")
		await button("Milk").click()
		await userEvent.keyboard("{Escape}")
		await expect.element(screen.getByText("No milk")).toBeVisible()
		expect(safety()).toBe("- Leo: no shellfish\n- Leo: no nuts\n- Leo: no milk")
	})

	test("a rule in their own words is taken off with a tap, and is nobody's to check any more", async () => {
		const seed = (fake: FakeBackend) => {
			connectAgent({ db: fake.db, now: Date.now }, CLAUDE)
			const doc = fake.db.all("contextDocs").find((each) => each.kind === "safety")
			const more = "- Leo: nuts (severe)\n- Leo: eggs only baked"
			fake.db.patch(String(doc?._id), { content: `${doc?.content}\n${more}` })
		}
		const { screen, button, safety } = await mount({ seed, step: "kitchen" })
		await expect
			.element(screen.getByText("Check yourself: Nuts (severe), Eggs only baked"))
			.toBeVisible()
		await button(/^Leo/).click()
		const rule = button("Eggs only baked")
		await expect.element(rule).toHaveAttribute("aria-pressed", "true")
		// Off, on again, and off: word for word it can only come back while the sheet is open.
		for (const _tap of [1, 2, 3]) await rule.click()
		await expect.element(rule).toHaveAttribute("aria-pressed", "false")
		expect(safety()).toContain("eggs only baked")
		await userEvent.keyboard("{Escape}")
		await expect.element(screen.getByText("Check yourself: Nuts (severe)")).toBeVisible()
		await expect.poll(safety).toBe("- Leo: no shellfish\n- Leo: nuts (severe)")
		expect(screen.getByText("Eggs only baked").query()).toBeNull()
	})

	test("a food is saved with the tap, and a word once its field is left", async () => {
		const { button, screen, safety } = await open()
		await button("Something else").click()
		const field = screen.getByRole("textbox", { name: "Something else" })
		await field.fill("kiwi")
		await button("Milk").click()
		await expect.poll(safety).toBe("- Leo: no shellfish\n- Leo: no kiwi\n- Leo: no milk")
		await button("Shellfish").click()
		await expect.poll(safety).toBe("- Leo: no kiwi\n- Leo: no milk")
		await button("Hen").click()
		await expect.element(button("Hen")).toHaveAttribute("aria-pressed", "true")
	})

	test("a name somebody has already is refused, which is said, and nothing else is lost by it", async () => {
		const { button, screen, safety, told } = await open()
		await screen.getByRole("textbox", { name: "Name" }).fill("Mia")
		await button("Nuts").click()
		await userEvent.keyboard("{Escape}")
		await expect.poll(() => told).toEqual(["There is already a Mia here."])
		expect(safety()).toBe("- Leo: no shellfish\n- Leo: no nuts")
		await expect.element(button(/^Leo/)).toMatchTextContent("No nuts")
	})

	test("the page left with the sheet still open saves what was typed", async () => {
		const { screen, button, safety } = await open()
		await screen.getByRole("textbox", { name: "Name" }).fill("Leonard")
		await button("Something else").click()
		await screen.getByRole("textbox", { name: "Something else" }).fill("nuts")
		await screen.unmount()
		await expect.poll(safety).toBe("- Leonard: no shellfish\n- Leonard: no nuts")
	})
})

test("what counts for everybody reads the way it is meant, and leads to where it is changed", async () => {
	const seed = (fake: FakeBackend) => {
		const content = "- Household: no nuts\n- Household: vegetarian\n- Ana: vegan"
		fake.db.insert("contextDocs", { kind: "safety", content, version: 2 })
		setUp({ db: fake.db, now: Date.now }, { people: [{ name: "Ana" }] })
	}
	const { screen, button, titled } = await mount({ seed, step: "kitchen", draft: OWN })
	await expect.element(button("Everyone: vegetarian")).toBeVisible()
	await expect.element(screen.getByText("Vegan", { exact: true })).toBeVisible()
	await button("Nobody eats nuts").click()
	await titled("Is there anything someone can't eat?")
	await button("Nuts").click()
	await button("Next").click()
	await titled("What would you all eat?")
})

describe("on to the Plan", () => {
	test("Skip for now writes a skipped answer and plans nothing", async () => {
		const { fake, exits, button, dinners } = await mount()
		await button("Skip for now").click()
		await expect.poll(() => exits).toEqual(["/plan"])
		expect(fake.db.all("agentOnboardingProfiles")[0]?.skipped).toBe(true)
		expect(dinners()).toEqual([])
	})

	test("nothing to choose from leads on, and does not come back here", async () => {
		const { fake, exits, button } = await mount({
			step: "choose",
			seed: ({ db }) => {
				for (const { _id } of db.all("catalogEntries")) db.delete(_id)
			},
		})
		await button("See your plan").click()
		await expect.poll(() => exits).toEqual(["/plan"])
		expect(fake.db.all("agentOnboardingProfiles")[0]?.skipped).toBe(true)
	})

	test("a kitchen that can't be read says so, and there is a way on", async () => {
		const { fake, screen, exits, button } = await mount({
			step: "kitchen",
			seed: (fake) => fake.failQuery("kitchen:get", fakeDomainError("busy", "Try again.")),
		})
		await expect.element(screen.getByRole("alert")).toHaveTextContent("Try again.")
		fake.failQuery("kitchen:get", undefined)
		await button("Retry").click()
		await expect.element(button("See your plan")).toBeVisible()
		await button("See your plan").click()
		await expect.poll(() => exits).toEqual(["/plan"])
	})

	test("dishes that can't be read can be asked for again", async () => {
		const { fake, screen, button } = await mount({
			step: "choose",
			seed: (fake) => fake.failQuery("kitchen:board", fakeDomainError("busy", "Try again.")),
		})
		await expect.element(screen.getByRole("alert")).toHaveTextContent("Try again.")
		fake.failQuery("kitchen:board", undefined)
		await button("Retry").click()
		await expect.element(button(/^Shakshuka/)).toBeVisible()
	})
})

describe("on a small phone", () => {
	const NAMES = ["Tom", "Noah", "Ida", "Bartholomew", "Anna-Lena", "Oma", "Opa"]
	const family = (fake: FakeBackend) => {
		sits(...NAMES)(fake)
		setCantEat({ db: fake.db, now: Date.now }, "run", "Bartholomew", ["shellfish", "nuts"])
		setCantEat({ db: fake.db, now: Date.now }, "run", "Household", ["raw celery"])
	}
	const own: Setup = { draft: { ...OWN, names: "Granny Weatherwax and Christopher" }, seed: family }
	test.each<[string, Setup]>([
		["who", { step: "who" }],
		["connect", { step: "connect", draft: { agent: "chatgpt" } }],
		["table", { ...own, step: "table" }],
		["food", { ...own, step: "food" }],
		["choose", { step: "choose" }],
	])("nothing runs off the side of %s, and its title has the focus", async (_step, setup) => {
		await page.viewport(320, 568)
		const { screen } = await mount(setup)
		const title = screen.getByRole("heading", { level: 1 })
		await expect.element(title).toHaveFocus()
		expect(screen.getByRole("main").element().scrollWidth).toBeLessThanOrEqual(320)
		for (const each of document.querySelectorAll("main button, main li")) {
			const { left, right } = each.getBoundingClientRect()
			expect(left).toBeGreaterThanOrEqual(0)
			expect(right).toBeLessThanOrEqual(320)
		}
	})

	test("every way on from the first page is in sight on an iPhone SE", async () => {
		await page.viewport(375, 667)
		const { button } = await mount()
		for (const name of [/^ChatGPT/, "Claude", /^Buna's own/, "I use another one", "Skip for now"]) {
			await expect.element(button(name)).toBeVisible()
			expect(button(name).element().getBoundingClientRect().bottom).toBeLessThanOrEqual(667)
		}
	})
})
