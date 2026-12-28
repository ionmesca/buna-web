// Onboarding in Chromium on the fake backend: the first evening of somebody who just signed up, both
// ways round (their own agent, or Buna's two questions), up to three dinners on the Plan; the ways back
// and out; what happens when a write or a copy fails; and that a small phone holds all of it.
import "../../../design-system/styles/app.css"
import { useState } from "react"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { ActionsProvider, createRegistry, createRunner, undoRun } from "@/actions"
import { BackendProvider, type BackendRuntime, realClock } from "@/backend"
import {
	createFakeBackend,
	createScriptedChat,
	type FakeBackend,
	fakeDomainError,
	sseTurn,
} from "@/backend/fake"
import { createFakeAuth } from "@/backend/fake/fakeAuth"
import { setUp } from "@/backend/fake/handlers/kitchen"
import { setCantEat } from "@/backend/fake/handlers/kitchen-people"
import { observeConnection } from "@/backend/query"
import { createScreenContext } from "@/context/screen-context"
import { HOUSEHOLD } from "../../../../fixtures/household"
import { connectAgent, seedFirstKitchen } from "../../../../fixtures/household/first-kitchen"
import { onboardingActions } from "../index"
import type { OnboardingStep } from "../status"
import { createDraftStore, type OnboardingDraft } from "./draft"
import { OnboardingScreen } from "./OnboardingScreen"

const CLAUDE = { key: "claude", name: "Claude" }
const OWN: Partial<OnboardingDraft> = { agent: "buna" }
/** They said that Sam eats with them. */
const SAM = { ...OWN, seated: true, guests: [{ key: "seat-1", name: "Sam" }] }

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

function runtimeFor(fake: FakeBackend): BackendRuntime {
	const ana = HOUSEHOLD.members[0]
	return {
		mode: "fake",
		client: fake.client,
		auth: createFakeAuth({
			users: [{ email: ana.email, password: "fake-password", name: ana.name }],
			signedInAs: ana.email,
		}),
		chat: createScriptedChat((request) =>
			sseTurn(`t_${request.clientTurnId}`, request.clientTurnId, "Done."),
		),
		clock: realClock,
		connection: observeConnection(fake.client, { clock: realClock }),
		appOrigins: [],
	}
}

interface Setup {
	step?: OnboardingStep
	seed?: (fake: FakeBackend) => void
	draft?: Partial<OnboardingDraft>
}

async function mount({ step = "who", seed, draft }: Setup = {}) {
	const fake = createFakeBackend()
	seedFirstKitchen(fake.db)
	seed?.(fake)
	const runtime = runtimeFor(fake)
	const runner = createRunner({
		registry: createRegistry([...onboardingActions, undoRun]),
		client: fake.client,
		screen: createScreenContext(),
	})
	const store = createDraftStore(null, draft)
	const steps: string[] = [step]
	const exits: string[] = []
	function App() {
		const [current, setCurrent] = useState(step)
		const [navigate] = useState(() => (to: string) => {
			const next = /^\/onboarding\/(\w+)$/.exec(to)?.[1] as OnboardingStep | undefined
			if (!next) return void exits.push(to)
			steps.push(next)
			setCurrent(next)
		})
		return (
			<BackendProvider runtime={runtime}>
				<ActionsProvider runner={runner}>
					<OnboardingScreen step={current} draft={store} onNavigate={navigate} />
				</ActionsProvider>
			</BackendProvider>
		)
	}
	const screen = await render(<App />)
	const button = (name: string | RegExp) =>
		screen.getByRole("button", typeof name === "string" ? { name, exact: true } : { name })
	const titled = (name: string) =>
		expect.element(screen.getByRole("heading", { level: 1, name, exact: true })).toBeVisible()
	/** What a connected agent does from its own chat. */
	const agentSetsUp = () => {
		connectAgent({ db: fake.db, now: Date.now }, CLAUDE)
		fake.refresh()
	}
	const dinners = () =>
		fake.db
			.all("mealSlots")
			.filter((slot) => slot.deletedAt === undefined)
			.map((slot) => fake.db.get(String(slot.recipeId))?.title)
	const safety = () => fake.db.all("contextDocs").find((doc) => doc.kind === "safety")?.content
	const ctx = { db: fake.db, now: Date.now }
	const kitchen = () => {
		const said = (kind: string) =>
			fake.db
				.all("kitchenHabits")
				.filter((row) => row.kind === kind && !row.droppedAt)
				.map((row) => row.text)
		return { likes: said("like"), dislikes: said("dislike") }
	}
	/** What anybody else changes from elsewhere. */
	const meanwhile = (change: () => void) => {
		change()
		fake.refresh()
	}
	return {
		...{ fake, ctx, screen, store, steps, exits, button, titled },
		...{ agentSetsUp, meanwhile, dinners, safety, kitchen },
	}
}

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
		expect(safety()).toBe("- Leo: no shellfish\n- Mia: no nuts\n- Chris: no milk")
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

	test("a tap, or an answer, leaves the food in the field alone, and it counts on the way out", async () => {
		const { ctx, button, titled, safety, screen } = await mount({
			step: "food",
			draft: { agent: "claude", sent: true },
			seed: ({ db }) =>
				setUp(
					{ db, now: Date.now },
					{ people: [{ name: "Leo" }], by: CLAUDE, assumed: [{ who: "Leo", food: "fish" }] },
				),
		})
		await button(/^Leo/).click()
		await button("Something else").click()
		const field = screen.getByRole("textbox", { name: "Something else" })
		await field.fill("kiwi")
		await button("Milk").click()
		await expect.element(field).toHaveValue("kiwi")
		const asked = screen.getByRole("group", { name: "Can Leo eat fish?" })
		await asked.getByRole("button", { name: "No" }).click()
		await expect.element(field).toHaveValue("kiwi")
		await expect.element(screen.getByText("No kiwi")).toBeVisible()
		await button("Next").click()
		await titled("What would you all eat?")
		expect(safety()).toBe("- Leo: no milk\n- Leo: no fish\n- Leo: no kiwi")
		expect(ctx.db.all("kitchenSetups")[0]?.assumed).toEqual([])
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
		await button("ChatGPT").click()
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
			draft: { ...OWN, seated: true },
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
		const { screen, button, titled, dinners, safety } = await mount({ step: "choose", draft: OWN })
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

	test("asked again later, everyone the kitchen knows sits there, and nothing is lost", async () => {
		const seed = (fake: FakeBackend) => connectAgent({ db: fake.db, now: Date.now }, CLAUDE)
		const { screen, button, titled, safety } = await mount({ seed, step: "table", draft: OWN })
		await expect.element(button("Leo")).toBeVisible()
		await screen.getByRole("textbox").fill("Ida")
		await button("Next").click()
		await expect.element(screen.getByText("No shellfish")).toBeVisible()
		await button("Next").click()
		await titled("What would you all eat?")
		expect(safety()).toBe("- Leo: no shellfish")
	})

	test("what is known in somebody's own words stands there, so the answer isn't Nothing", async () => {
		const seed = (fake: FakeBackend) => {
			const content = "- Sam: eggs only baked\n- Sam: no fish\n- Everyone: careful with nuts"
			fake.db.insert("contextDocs", { kind: "safety", content, version: 2 })
		}
		const { screen, button, titled, safety } = await mount({ seed, step: "table", draft: OWN })
		await screen.getByRole("textbox").fill("Sam")
		await button("Next").click()
		await expect.element(screen.getByText("Eggs only baked", { exact: true })).toBeVisible()
		await expect.element(screen.getByText("No fish")).toBeVisible()
		await expect.element(screen.getByText("Careful with nuts")).toBeVisible()
		const before = safety()
		await button("Next").click()
		await titled("What would you all eat?")
		expect(safety()).toBe(before)
	})

	test("tapped to put a name right, or because they don't eat here: the allergy goes where they go", async () => {
		const seed = (fake: FakeBackend) => connectAgent({ db: fake.db, now: Date.now }, CLAUDE)
		const { screen, button, titled, safety } = await mount({ seed, step: "table", draft: OWN })
		const name = screen.getByRole("textbox", { name: "Name" })
		await button("Leo").click()
		await expect.element(screen.getByRole("dialog")).toHaveFocus()
		await name.fill("mia")
		await expect
			.element(screen.getByRole("alert"))
			.toHaveTextContent("There is already a Mia here.")
		await name.fill("Maximilian")
		await userEvent.keyboard("{Enter}")
		await button("Chris").click()
		await button("Remove").click()
		await expect.element(screen.getByText("Chris")).not.toBeInTheDocument()
		await expect.element(screen.getByRole("textbox", { name: "Who eats with you?" })).toHaveFocus()
		await button("Ana").click()
		await expect.element(name).toBeVisible()
		expect(button("Remove").query()).toBeNull()
		await userEvent.keyboard("{Escape}")
		await expect.element(name).not.toBeInTheDocument()
		await button("Next").click()
		await expect.element(button(/^Maximilian/)).toMatchTextContent("No shellfish")
		await button("Next").click()
		await titled("What would you all eat?")
		expect(safety()).toBe("- Maximilian: no shellfish")
	})

	test("somebody just typed is tapped as well, and foods said about them follow the name", async () => {
		const { screen, button, titled, safety } = await mount({ step: "table", draft: OWN })
		await screen.getByRole("textbox").fill("Tom and the kids")
		await button("Next").click()
		await button(/^Kid 1/).click()
		await button("Milk").click()
		await button("Back").click()
		await expect.element(screen.getByRole("textbox")).toHaveValue("")
		await screen.getByRole("textbox").fill("Grandma")
		await button("Kid 1").click()
		await expect.element(screen.getByRole("dialog")).toHaveFocus()
		await screen.getByRole("textbox", { name: "Name" }).fill("Noah")
		await userEvent.keyboard("{Escape}")
		await expect.element(button("Grandma")).toBeVisible()
		await button("Next").click()
		await expect.element(button(/^Noah/)).toMatchTextContent("No milk")
		await button("Next").click()
		await titled("What would you all eat?")
		expect(safety()).toBe("- Noah: no milk")
	})

	test("said while alone, a food is theirs, and nobody's who sits down later", async () => {
		const { screen, button } = await mount({ step: "table", draft: OWN })
		await button("Just me").click()
		await button("Nuts").click()
		await button("Back").click()
		await screen.getByRole("textbox").fill("Tom")
		await button("Next").click()
		await expect.element(button(/^Ana/)).toMatchTextContent("No nuts")
		await expect.element(button("Tom")).toBeVisible()
		await expect.element(button("Nuts")).toHaveAttribute("aria-pressed", "false")
	})

	test("an agent that writes your card meanwhile takes nothing from the page", async () => {
		const { ctx, meanwhile, screen, button, titled, safety } = await mount({
			step: "food",
			draft: SAM,
		})
		await button(/^Ana/).click()
		await button("Nuts").click()
		await button("Something else").click()
		await screen.getByRole("textbox", { name: "Something else" }).fill("kiwi")
		meanwhile(() =>
			setUp(ctx, {
				people: [
					{ name: "Ana Maria", you: true },
					{ name: "Mia", cantEat: ["eggs"] },
				],
			}),
		)
		await expect.element(button(/^Ana Maria/)).toMatchTextContent("No kiwi")
		await expect.element(button(/^Ana Maria/)).toHaveAttribute("aria-pressed", "true")
		await button("Next").click()
		await titled("What would you all eat?")
		expect(safety()).toBe("- Mia: no eggs\n- Ana Maria: no nuts\n- Ana Maria: no kiwi")
	})

	test("fine for everyone after all, and learned again later: it isn't taken back a second time", async () => {
		const seed = (fake: FakeBackend) => {
			const content = "- Household: no nuts"
			fake.db.insert("contextDocs", { kind: "safety", content, version: 2 })
		}
		const { ctx, meanwhile, button, titled, safety } = await mount({
			seed,
			step: "food",
			draft: { ...OWN, seated: true, guests: [{ key: "seat-1", name: "Leo" }] },
		})
		await button("Nuts").click()
		await button("Nothing").click()
		await titled("What would you all eat?")
		expect(safety()).toBe("")
		meanwhile(() => setCantEat(ctx, "run", "Leo", ["nuts"]))
		await button("Back").click()
		await expect.element(button(/^Leo/)).toMatchTextContent("No nuts")
		await button("Next").click()
		await titled("What would you all eat?")
		expect(safety()).toBe("- Leo: no nuts")
	})

	test("a save that is refused says so on the page, and saves on the next press", async () => {
		const { fake, screen, button, titled } = await mount({ step: "food", draft: SAM })
		fake.failNext("kitchen:setUp", fakeDomainError("busy", "Try again."))
		await button("Nothing").click()
		await expect.element(screen.getByRole("alert")).toHaveTextContent("Try again.")
		// The keyboard is where it was.
		await expect.element(button("Nothing")).toHaveFocus()
		await button("Nothing").click()
		await titled("What would you all eat?")
	})

	test("Back while it saves wins: nobody is moved, and nothing is said until it is through", async () => {
		const { fake, screen, button, titled, steps, safety } = await mount({
			step: "food",
			draft: { ...SAM, cantEat: { "seat-1": { Shellfish: true } } },
		})
		await expect.element(button("Next")).toBeVisible()
		const release = fake.hold()
		await button("Next").click()
		// Nothing more is taken in: it would be gone with the page.
		await expect.poll(() => button("Nuts").element().closest("[inert]")).not.toBeNull()
		await button("Back").click()
		await titled("Who eats with you?")
		await expect.element(screen.getByRole("textbox")).toHaveAttribute("readonly")
		await expect.element(button("Next")).toHaveAttribute("aria-disabled", "true")
		release()
		await fake.settle()
		await expect.element(screen.getByRole("textbox")).not.toHaveAttribute("readonly")
		expect(steps).toEqual(["food", "table"])
		// The name put right now is his, saved already.
		await button("Sam").click()
		await expect.element(screen.getByRole("dialog")).toHaveFocus()
		await screen.getByRole("textbox", { name: "Name" }).fill("Sami")
		await userEvent.keyboard("{Enter}")
		await button("Next").click()
		await expect.element(button(/^Sami/)).toMatchTextContent("No shellfish")
		await button("Next").click()
		await titled("What would you all eat?")
		expect(safety()).toBe("- Sami: no shellfish")
	})

	test("somebody an agent adds while the others are saved stays, and is asked about next", async () => {
		const { fake, ctx, screen, button, titled, steps, safety } = await mount({
			step: "food",
			draft: { ...SAM, cantEat: { "seat-1": { Shellfish: true } } },
		})
		await expect.element(button("Next")).toBeVisible()
		const release = fake.hold()
		await button("Next").click()
		await expect.element(button("Next")).toHaveAttribute("aria-disabled", "true")
		setUp(ctx, {
			people: [{ name: "Ana" }, { name: "Mia", cantEat: ["nuts"] }],
			askedCantEat: false,
		})
		release()
		await expect.element(button(/^Mia/)).toMatchTextContent("No nuts")
		await expect.element(screen.getByRole("heading", { level: 1 })).toHaveFocus()
		expect(steps).toEqual(["food", "choose", "food"])
		await button("Next").click()
		await titled("What would you all eat?")
		expect(safety()).toBe("- Mia: no nuts\n- Sam: no shellfish")
	})

	test("another allergy said on the way back: what Buna chose is chosen again without it", async () => {
		const { button, titled, dinners } = await mount({ step: "food", draft: SAM })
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
		// Off, on again, and off: nothing is saved while the sheet is open.
		for (const _tap of [1, 2, 3]) await rule.click()
		await expect.element(rule).toHaveAttribute("aria-pressed", "false")
		expect(safety()).toContain("eggs only baked")
		await userEvent.keyboard("{Escape}")
		await expect.element(screen.getByText("Check yourself: Nuts (severe)")).toBeVisible()
		await expect.poll(safety).toBe("- Leo: no shellfish\n- Leo: nuts (severe)")
		expect(screen.getByText("Eggs only baked").query()).toBeNull()
	})

	test("a food in the field stays there when another one is tapped, and both are saved", async () => {
		const { button, screen, safety } = await open()
		await button("Something else").click()
		const field = screen.getByRole("textbox", { name: "Something else" })
		await field.fill("kiwi")
		await button("Milk").click()
		await expect.element(field).toHaveValue("kiwi")
		await button("Shellfish").click()
		await userEvent.keyboard("{Escape}")
		await expect.poll(safety).toBe("- Leo: no milk\n- Leo: no kiwi")
	})

	test("a name somebody has already is refused, and the allergy typed with it is saved", async () => {
		const { button, screen, safety } = await open()
		await screen.getByRole("textbox", { name: "Name" }).fill("Mia")
		await button("Nuts").click()
		await userEvent.keyboard("{Escape}")
		await expect.poll(safety).toBe("- Leo: no shellfish\n- Leo: no nuts")
		await expect.element(button(/^Leo/)).toMatchTextContent("No nuts")
	})

	test("the page left with the sheet still open saves what was tapped", async () => {
		const { screen, button, safety } = await open()
		await button("Nuts").click()
		await screen.unmount()
		await expect.poll(safety).toBe("- Leo: no shellfish\n- Leo: no nuts")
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
	const family: Partial<OnboardingDraft> = {
		agent: "buna",
		guests: ["Tom", "Noah", "Ida", "Bartholomew", "Anna-Lena", "Oma", "Opa"].map((name, at) => ({
			key: `seat-${at + 1}`,
			name,
		})),
		cantEat: { "seat-4": { Shellfish: true, Nuts: true }, Everyone: { "Raw celery": true } },
	}
	test.each<[string, Setup]>([
		["who", { step: "who" }],
		["connect", { step: "connect", draft: { agent: "chatgpt" } }],
		["table", { step: "table", draft: family }],
		["food", { step: "food", draft: family }],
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
		for (const name of ["ChatGPT", "Claude", /^Buna's own/, "I use another one", "Skip for now"]) {
			await expect.element(button(name)).toBeVisible()
			expect(button(name).element().getBoundingClientRect().bottom).toBeLessThanOrEqual(667)
		}
	})
})
