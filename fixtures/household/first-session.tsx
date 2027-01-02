// The first session as a browser test meets it: every page of it on the fake backend, with what an agent, or
// anybody else, does meanwhile. Tests only (src/domains/onboarding/ui/*.browser.test.tsx).
import { useState } from "react"
import { expect } from "vitest"
import { render } from "vitest-browser-react"
import { ActionsProvider, createRegistry, createRunner, undoRun } from "@/actions"
import { BackendProvider, type BackendRuntime, realClock } from "@/backend"
import { createFakeBackend, createScriptedChat, type FakeBackend, sseTurn } from "@/backend/fake"
import { createFakeAuth } from "@/backend/fake/fakeAuth"
import { setUp } from "@/backend/fake/handlers/kitchen"
import { observeConnection } from "@/backend/query"
import { createScreenContext } from "@/context/screen-context"
import { onboardingActions } from "../../src/domains/onboarding"
import type { OnboardingStep } from "../../src/domains/onboarding/status"
import { createDraftStore, type OnboardingDraft } from "../../src/domains/onboarding/ui/draft"
import { OnboardingScreen } from "../../src/domains/onboarding/ui/OnboardingScreen"
import { connectAgent, seedFirstKitchen } from "./first-kitchen"
import { HOUSEHOLD } from "./index"

export const CLAUDE = { key: "claude", name: "Claude" }
export const OWN: Partial<OnboardingDraft> = { agent: "buna" }

/** They said that these eat with them, and nobody has asked about foods. */
export const sits =
	(...names: string[]) =>
	({ db }: FakeBackend) => {
		const people = ["Ana", ...names].map((name) => ({ name }))
		setUp({ db, now: Date.now }, { people, askedCantEat: false })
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

export interface Setup {
	step?: OnboardingStep
	seed?: (fake: FakeBackend) => void
	draft?: Partial<OnboardingDraft>
	/** In place of onboarding's own. */
	actions?: typeof onboardingActions
}

export async function mount({
	step = "who",
	seed,
	draft,
	actions = onboardingActions,
}: Setup = {}) {
	const fake = createFakeBackend()
	seedFirstKitchen(fake.db)
	seed?.(fake)
	const runtime = runtimeFor(fake)
	/** What is said in a line over the page, wherever they are by then. */
	const told: string[] = []
	let undoable: { runId: string } | undefined
	const runner = createRunner({
		registry: createRegistry([...actions, undoRun]),
		client: fake.client,
		screen: createScreenContext(),
		acks: {
			show(ack) {
				told.push(ack.message)
				undoable = ack.undo?.input ?? undoable
			},
		},
	})
	const store = createDraftStore(null, draft)
	const steps: string[] = [step]
	const exits: string[] = []
	/** Where the browser's own Back and Forward lead: no page is asked. */
	let visit: (step: OnboardingStep) => void = () => {}
	function App() {
		const [current, setCurrent] = useState(step)
		visit = setCurrent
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
	/** Claude gets its connection, and has said nothing yet. */
	const connects = (how: { onThisComputer?: boolean } = {}) =>
		void fake.db.insert("bearerTokens", {
			userId: fake.db.all("users").find((user) => user.email === HOUSEHOLD.members[0].email)?._id,
			householdId: fake.db.all("households")[0]?._id,
			label: "Claude",
			tokenClass: "full",
			createdAt: Date.now(),
			provenHost: "claude.ai",
			...how,
		})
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
		...{ agentSetsUp, connects, meanwhile, dinners, safety, kitchen, told },
		visit: (to: OnboardingStep) => visit(to),
		/** The Undo in the last of those lines. */
		undo: () => runner.run("undo_run", undoable, { source: "test" }),
	}
}
