// Onboarding in Chromium on the fake backend: the claimed owner's morning, end to end inside the
// onboarding room (PLAN 1.7a): the table, Keep off by seat, the first plan's cards kept or left
// out, Plan my meals with a refused card and its Retry, the list, and every way out landing on
// Plan. Set VITE_S2_SHOTS to a directory to also write the review shots (both frames, both themes).
import "../../../design-system/styles/app.css"
import { useState } from "react"
import { describe, expect, test } from "vitest"
import { page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { ActionsProvider, createRegistry, createRunner, undoRun } from "@/actions"
import { api, BackendProvider, type BackendRuntime, realClock } from "@/backend"
import {
	createFakeBackend,
	createScriptedChat,
	type FakeBackend,
	type FakeContext,
	type FakeHandlers,
	fakeDomainError,
	sseTurn,
} from "@/backend/fake"
import { createFakeAuth } from "@/backend/fake/fakeAuth"
import { observeConnection } from "@/backend/query"
import { createScreenContext } from "@/context/screen-context"
import { HOUSEHOLD } from "../../../../fixtures/household"
import {
	enableWebSearch,
	PEANUT_NOODLES,
	SAFE_DISHES,
	seedCatalog,
	seedFirstSession,
	seedHouseholdRecipes,
} from "../../../../fixtures/household/onboarding"
import { onboardingTestHandlers } from "../../../../fixtures/household/onboarding-fakes"
import { onboardingActions } from "../index"
import type { OnboardingStep } from "../rules"
import { createDraftStore, type OnboardingDraft } from "./draft"
import { OnboardingScreen } from "./OnboardingScreen"

interface Setup {
	step: OnboardingStep
	seed?: (fake: FakeBackend) => void
	draft?: Partial<OnboardingDraft>
}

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

/** An import saved in the Library (S5's to fake for real): the three safe dishes become the
 * household's own recipes. */
const savedImport: FakeHandlers = {
	"importJobs:saveImportedRecipe": (ctx: FakeContext) => {
		seedHouseholdRecipes(ctx.db, SAFE_DISHES)
		return { outcome: "saved" }
	},
}

async function mount({ step, seed, draft }: Setup) {
	const fake = createFakeBackend({ handlers: { ...onboardingTestHandlers, ...savedImport } })
	seedFirstSession(fake.db)
	seed?.(fake)
	const runtime = runtimeFor(fake)
	const runner = createRunner({
		registry: createRegistry([...onboardingActions, undoRun]),
		client: fake.client,
		screen: createScreenContext(),
	})
	const store = createDraftStore(null, draft)
	const exits: string[] = []
	function App() {
		const [current, setCurrent] = useState(step)
		const navigate = (to: string) => {
			const next = /^\/onboarding\/(\w+)$/.exec(to)?.[1] as OnboardingStep | undefined
			if (next) setCurrent(next)
			else exits.push(to)
		}
		return (
			<BackendProvider runtime={runtime}>
				<ActionsProvider runner={runner}>
					<OnboardingScreen step={current} draft={store} onNavigate={navigate} />
				</ActionsProvider>
			</BackendProvider>
		)
	}
	const screen = await render(<App />)
	return { fake, exits, screen, store }
}

const catalog = (fake: FakeBackend) => seedCatalog(fake.db, [...SAFE_DISHES, PEANUT_NOODLES])

describe("the first plan from the catalog", () => {
	test("the table and its Keep off become cards without the excluded dish; kept ones are planned", async () => {
		const { fake, exits, screen, store } = await mount({ step: "table", seed: catalog })
		// The cover layer has no shell frame: each step is the page's one main landmark.
		await expect.element(screen.getByRole("main")).toBeInTheDocument()
		await userEvent.fill(
			screen.getByRole("textbox", { name: "Tell Buna who's at the table" }),
			"Me, Sam and Mia",
		)
		await expect.element(screen.getByText("Mia", { exact: true })).toBeVisible()
		await screen.getByRole("button", { name: "Send" }).click()
		await expect.element(screen.getByRole("heading", { name: "Cooking for three" })).toBeVisible()
		await screen.getByRole("button", { name: "Peanuts" }).click()
		await screen.getByRole("radio", { name: "Mia" }).click({ force: true })
		await expect
			.element(screen.getByText("Just for Mia. Dimmed ones apply to everyone."))
			.toBeVisible()
		await expect
			.element(screen.getByRole("button", { name: "Peanuts, kept off for everyone" }))
			.toHaveAttribute("aria-disabled", "true")
		await screen.getByRole("button", { name: "Looks right" }).click()
		await expect.element(screen.getByRole("heading", { name: "Next 3 days" })).toBeVisible()
		await expect.element(screen.getByText("Nothing with peanuts")).toBeVisible()
		const cards = screen.getByRole("list", { name: "Suggested dinners" })
		await expect.element(cards.getByText("Baked potatoes")).toBeVisible()
		expect(cards.getByText("Peanut noodles").query()).toBeNull()
		await screen.getByRole("button", { name: "Leave out Vegetable rice" }).click()
		await screen.getByRole("button", { name: "Plan my meals" }).click()
		await expect
			.element(screen.getByRole("heading", { name: "One list for the house" }))
			.toBeVisible()
		await expect.element(screen.getByText("4 potatoes")).toBeVisible()
		expect(fake.db.all("mealSlots").map((slot) => slot.title)).toEqual([
			"Chickpea curry",
			"Baked potatoes",
		])
		expect(fake.db.all("contextDocs").find((doc) => doc.kind === "safety")?.content).toBe(
			"- Household: no peanuts",
		)
		await screen.getByRole("button", { name: "See my plan" }).click()
		expect(exits).toEqual(["/plan"])
		// Done: the draft is forgotten, so a later visit (or another person on this tab) starts fresh.
		expect(store.get().text).toBe("")
	})

	test("a refused card says so with Retry; the rest are planned, and Retry adds it once", async () => {
		const { fake, screen } = await mount({
			step: "plan",
			seed: catalog,
			draft: { text: "Me and Sam" },
		})
		await expect.element(screen.getByText("Baked potatoes")).toBeVisible()
		fake.failNext("agent/proposals:acceptRecommendation", fakeDomainError("busy", "Try again."))
		await screen.getByRole("button", { name: "Plan my meals" }).click()
		await expect.element(screen.getByText("Couldn't add this one")).toBeVisible()
		expect(fake.db.all("mealSlots")).toHaveLength(2)
		await screen.getByRole("button", { name: "Retry" }).click()
		await expect.poll(() => fake.db.all("mealSlots").length).toBe(3)
		await expect.element(screen.getByRole("button", { name: "Continue" })).toBeVisible()
	})
})

describe("an empty instance", () => {
	test("Import a few recipes stays up while recipes arrive; Plan my meals then offers them", async () => {
		const { fake, screen } = await mount({
			step: "cooking",
			draft: { text: "Me and Sam" },
		})
		await screen.getByRole("button", { name: "Looks right" }).click()
		await expect
			.element(screen.getByRole("heading", { name: "Import a few recipes" }))
			.toBeVisible()
		// Saved elsewhere (the Library's review): the step must not swap itself out underneath.
		await fake.client.mutation(api.importJobs.saveImportedRecipe, {} as never)
		await expect.element(screen.getByRole("button", { name: "Plan my meals" })).toBeVisible()
		expect(screen.getByText("Nothing here fits", { exact: false }).query()).toBeNull()
		await screen.getByRole("button", { name: "Plan my meals" }).click()
		const cards = screen.getByRole("list", { name: "Suggested dinners" })
		await expect.element(cards.getByText("Baked potatoes")).toBeVisible()
	})

	test("asks for a few recipes, with no web-search door when the agent cannot search", async () => {
		const { screen } = await mount({ step: "plan", draft: { text: "Me", asked: true } })
		await expect
			.element(screen.getByRole("heading", { name: "Import a few recipes" }))
			.toBeVisible()
		expect(screen.getByRole("button", { name: "Let Buna find some" }).query()).toBeNull()
	})

	test("the web-search door shows when the agent can search", async () => {
		const { screen } = await mount({ step: "plan", seed: (fake) => enableWebSearch(fake.db) })
		await expect.element(screen.getByRole("button", { name: "Let Buna find some" })).toBeVisible()
	})
})

describe("leaving while Looks right saves", () => {
	test("Back wins: the save finishing later neither moves the person nor rewrites the draft", async () => {
		const { fake, screen, store } = await mount({
			step: "cooking",
			seed: catalog,
			draft: { text: "Me and Sam" },
		})
		const release = fake.hold()
		await screen.getByRole("button", { name: "Looks right" }).click()
		await expect.element(screen.getByRole("button", { name: "Skip" })).toBeDisabled()
		await screen.getByRole("button", { name: "Back" }).click()
		await expect.element(screen.getByRole("heading", { name: "Who's at the table?" })).toBeVisible()
		release()
		await fake.settle()
		await new Promise((resolve) => setTimeout(resolve, 300))
		await expect.element(screen.getByRole("heading", { name: "Who's at the table?" })).toBeVisible()
		expect(store.get().asked).toBe(false)
		expect(fake.db.all("agentChatMessages")).toEqual([])
	})
})

describe("Skip", () => {
	test("from Welcome writes a skipped answer and lands on Plan with nothing planned", async () => {
		const { fake, exits, screen } = await mount({ step: "welcome", seed: catalog })
		await expect.element(screen.getByRole("main")).toBeInTheDocument()
		await screen.getByRole("button", { name: "Skip for now" }).click()
		await expect.poll(() => exits).toEqual(["/plan"])
		expect(fake.db.all("agentOnboardingProfiles")[0]?.skipped).toBe(true)
		expect(fake.db.all("mealSlots")).toEqual([])
	})
})

describe("layout", () => {
	const box = (element: Element) => element.getBoundingClientRect()

	test("on a wide screen Send sits right under the composer", async () => {
		await page.viewport(1440, 900)
		const { screen } = await mount({ step: "table", draft: { text: "Me, Sam, Mia and Leo" } })
		const composer = screen.getByRole("textbox", { name: "Tell Buna who's at the table" })
		const send = screen.getByRole("button", { name: "Send" })
		await expect.element(send).toBeVisible()
		const gap = box(send.element()).top - box(composer.element()).bottom
		expect(gap).toBeGreaterThanOrEqual(0)
		expect(gap).toBeLessThan(96)
	})

	test("on a wide screen a tall step keeps Looks right in the window", async () => {
		await page.viewport(1440, 900)
		const { screen } = await mount({ step: "cooking", draft: { text: "Me, Sam, Mia and Leo" } })
		await screen.getByRole("button", { name: "More" }).click()
		const looksRight = screen.getByRole("button", { name: "Looks right" })
		await expect.element(looksRight).toBeVisible()
		// Taller than the window, so the bar has to hold its place while the page scrolls.
		expect(document.documentElement.scrollHeight).toBeGreaterThan(900)
		for (const top of [0, document.documentElement.scrollHeight]) {
			window.scrollTo(0, top)
			await new Promise(requestAnimationFrame)
			expect(box(looksRight.element()).top).toBeGreaterThanOrEqual(0)
			expect(box(looksRight.element()).bottom).toBeLessThanOrEqual(900)
		}
		window.scrollTo(0, 0)
	})

	test("under the desktop's compact density, the steps keep the phone's 17 px type", async () => {
		await page.viewport(1440, 900)
		document.documentElement.dataset.density = "compact"
		try {
			const { screen } = await mount({ step: "cooking", draft: { text: "Me and Sam" } })
			const name = screen.getByText("Sam", { exact: true }).first()
			await expect.element(name).toBeVisible()
			expect(getComputedStyle(name.element()).fontSize).toBe("17px")
		} finally {
			delete document.documentElement.dataset.density
		}
	})

	test.each([
		["Me, Sam, Mia and Leo", ["Everyone", "You", "Sam", "Mia", "Leo"]],
		["Me, Sam, Mia, Leo and Anna-Lena", ["Everyone", "You", "Sam", "Mia", "Leo", "Anna-Lena"]],
		["Me, Sam, Sara and Leo", ["Everyone", "You", "Sam", "Sara", "Leo"]],
	])("on a phone every seat fits, named for a screen reader: %s", async (text, seats) => {
		await page.viewport(390, 844)
		const { screen } = await mount({ step: "cooking", draft: { text } })
		const group = screen.getByRole("group", { name: "Whose list" })
		await expect.element(group).toBeVisible()
		for (const seat of seats) {
			const radio = screen.getByRole("radio", { name: seat })
			const label = radio.element().closest("label") as Element
			expect(box(label).left).toBeGreaterThanOrEqual(0)
			expect(box(label).right).toBeLessThanOrEqual(390)
		}
		expect(group.element().scrollWidth).toBeLessThanOrEqual(group.element().clientWidth)
		// No two people's seats look alike: a face's initial, or the name when initials match.
		const looks = seats.slice(1).map((seat) => {
			const label = screen.getByRole("radio", { name: seat }).element().closest("label") as Element
			return [...label.children]
				.filter((child) => !child.matches("input, .sr-only"))
				.map((child) => child.textContent)
				.join("")
		})
		expect(new Set(looks).size).toBe(looks.length)
	})

	// The table is the hero: faces stay large while the row fits on one line, and step down only
	// as far as one line needs (never below 56 px, where they wrap instead).
	test.each([
		[1440, 900, "Me", 88, 1],
		[1440, 900, "Me and Sam", 88, 1],
		[1440, 900, "Me, Sam, Mia and Leo", 88, 1],
		[390, 844, "Me, Sam and Mia", 88, 1],
		[390, 844, "Me, Sam, Mia and Leo", 72, 1],
		[390, 844, "Me, Alexandra, Christopher and Anna-Lena", 72, 1],
		[390, 844, "Me, Sam, Mia, Leo, Anna and Ben", 56, 2],
	])(
		"at %i×%i the table’s faces for “%s” are at least %i px, on %i line(s)",
		async (width, height, text, least, lines) => {
			await page.viewport(width, height)
			const { screen } = await mount({ step: "table", draft: { text } })
			const list = screen.getByRole("list", { name: "At the table" })
			await expect.element(list).toBeVisible()
			const faces = [...list.element().querySelectorAll("li > [aria-hidden='true']")].map(box)
			expect(faces.length).toBeGreaterThan(0)
			for (const face of faces) {
				expect(face.width).toBeGreaterThanOrEqual(least)
				expect(face.width).toBeLessThanOrEqual(88)
				expect(face.right).toBeLessThanOrEqual(width)
			}
			expect(new Set(faces.map((face) => Math.round(face.top))).size).toBe(lines)
		},
	)
})

// ------------------------------------------------------------------ review shots (opt-in)

const SHOTS = import.meta.env.VITE_S2_SHOTS as string | undefined

const FRAMES = [
	{ name: "phone", width: 390, height: 844 },
	{ name: "desktop", width: 1440, height: 900 },
] as const

async function shoot(
	name: string,
	setup: Setup,
	act?: (screen: Awaited<ReturnType<typeof mount>>["screen"]) => Promise<void>,
) {
	for (const theme of ["light", "dark"] as const)
		for (const frame of FRAMES) {
			document.documentElement.dataset.theme = theme
			document.body.style.background = "var(--color-background)"
			await page.viewport(frame.width, frame.height)
			const mounted = await mount(setup)
			await act?.(mounted.screen)
			await new Promise((resolve) => setTimeout(resolve, 1400))
			await page.screenshot({ path: `${SHOTS}/${name}-${frame.name}-${theme}.png` })
			mounted.screen.unmount()
		}
}

describe.skipIf(!SHOTS)("review shots", () => {
	const table = { text: "Me, Sam, Mia and Leo. Sam’s late on Thursdays." }
	test("every step and state", { timeout: 300_000 }, async () => {
		await shoot("1-welcome", { step: "welcome" })
		await shoot("2-table-empty", { step: "table" })
		await shoot("2-table-typed", { step: "table", draft: table })
		await shoot("3-cooking", { step: "cooking", draft: table })
		await shoot(
			"3-cooking-picks-mia",
			{
				step: "cooking",
				draft: {
					...table,
					picks: [
						{ item: "Peanuts", who: "Everyone" },
						{ item: "Sesame", who: "Mia" },
						{ item: "Coriander", who: "Sam" },
					],
				},
			},
			async (screen) => {
				await screen.getByRole("radio", { name: "Mia" }).click({ force: true })
			},
		)
		await shoot("3-cooking-more-typing", { step: "cooking", draft: table }, async (screen) => {
			await screen.getByRole("button", { name: "More" }).click()
			await screen.getByRole("button", { name: "Something else" }).click()
			await userEvent.keyboard("shellfish")
		})
		const picks = [{ item: "Peanuts", who: "Everyone" }]
		await shoot(
			"4-plan-cards",
			{ step: "plan", seed: catalog, draft: { ...table, picks } },
			async (screen) => {
				await expect.element(screen.getByText("Baked potatoes")).toBeVisible()
				await screen.getByRole("button", { name: "Leave out Vegetable rice" }).click()
			},
		)
		await shoot("4-plan-none-fit", {
			step: "plan",
			seed: (fake) => seedCatalog(fake.db, [PEANUT_NOODLES]),
			draft: { ...table, picks, asked: true },
		})
		await shoot("4-plan-bring", { step: "plan", draft: { ...table, asked: true } })
		await shoot("4-plan-bring-search", {
			step: "plan",
			seed: (fake) => enableWebSearch(fake.db),
			draft: { ...table, asked: true },
		})
		await shoot("5-list", { step: "plan", seed: catalog, draft: table }, async (screen) => {
			await screen.getByRole("button", { name: "Plan my meals" }).click()
			await expect.element(screen.getByText("4 potatoes")).toBeVisible()
		})
	})
})
