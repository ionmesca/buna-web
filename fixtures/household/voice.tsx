// Voice on the fake backend, for browser tests and shots: Ana's Kitchen signed in, the real runner
// with the voice actions and a stand-in `open_ask` (P1's, recorded), and the fake voice pair
// (`createFakeVoice`) in place of GPT-Live and `agent/live:*`. No microphone, network or model.
// Turns voice on for the build (`window.BUNA_CONFIG.voice`) and clears this device's voice keys.
import type { ReactNode } from "react"
import { z } from "zod"
import {
	type AckSink,
	ActionsProvider,
	createRegistry,
	createRunner,
	defineAction,
	type Runner,
} from "../../src/actions"
import { api, BackendProvider, type BackendRuntime, realClock } from "../../src/backend"
import { createFakeBackend, createScriptedChat, sseTurn } from "../../src/backend/fake"
import { createFakeAuth } from "../../src/backend/fake/fakeAuth"
import { createFakeVoice, type FakeVoice } from "../../src/backend/fake/voice"
import { observeConnection } from "../../src/backend/query"
import { createScreenContext, ScreenContextProvider } from "../../src/context"
import { voiceActions } from "../../src/domains/voice"
import { HOUSEHOLD, seedHousehold } from "./index"

const openAskStandIn = (opened: boolean[]) =>
	defineAction({
		name: "open_ask",
		title: "Open Ask Buna",
		description: "Use when the person wants the chat with Buna open.",
		phase: "orient",
		input: z.strictObject({ open: z.boolean().optional().describe("true opens, false closes.") }),
		effect: "navigate",
		risk: "read",
		confirm: "none",
		idempotent: "natural",
		load: async () => ({
			default: {
				async run(_ctx, input: { open?: boolean }) {
					opened.push(input.open ?? true)
					return { ok: true as const, summary: "Opened" }
				},
			},
		}),
	})

export interface VoiceApp {
	voice: FakeVoice
	runner: Runner
	runtime: BackendRuntime
	/** Each `open_ask` the voice surfaces ran. */
	openedAsk: boolean[]
	Providers(props: { children: ReactNode }): ReactNode
	/** Gives Ana a second household; the call it returns makes that one her current household. */
	otherHousehold(): () => Promise<unknown>
	/** Removes Ana's only membership elsewhere: the backend now confirms she has no household. */
	loseHousehold(): Promise<void>
	/**
	 * Ana's household read stops answering, so the page knows her but not her household (the read
	 * fails until let through, which voice reads like one still loading); the call it returns lets
	 * the read answer.
	 */
	holdHousehold(): () => Promise<void>
	/**
	 * A runner with Talk alone, whose code arrives only when let in (a first use on a slow
	 * connection): `letIn` hands the oldest waiting press its code.
	 */
	slowTalk(acks?: AckSink): { runner: Runner; letIn(): void }
	/** The connection to the backend drops; the call it returns brings it back. */
	offline(): () => void
	/**
	 * Gives Ana a second household and makes it her default from this tab, as Settings' Make default
	 * does: the Default flag moves at once (its optimistic update) and the write waits on its way;
	 * the call it returns lets it land.
	 */
	switchHere(): Promise<() => Promise<void>>
	/** This tab's writes wait on their way (sent, not yet landed); the call it returns lets them land. */
	holdWrites(): () => void
}

/** Voice on for this page; consent given or not; device kill switch cleared. */
export function enableVoice({ consented = false }: { consented?: boolean } = {}): void {
	window.BUNA_CONFIG = { voice: "on", convexUrl: "http://127.0.0.1:3210" }
	localStorage.removeItem("buna.voice.disabled")
	if (consented) localStorage.setItem("buna.voice.consent.acceptedAt", "1759536000000")
	else localStorage.removeItem("buna.voice.consent.acceptedAt")
}

export function createVoiceApp(): VoiceApp {
	const fake = createFakeBackend({ latencyMs: 0 })
	const seeded = seedHousehold(fake.db)
	// Who the fake backend sees as signed in (its one convention): Ana, membership or not.
	fake.db.insert("fakeSession", { userId: seeded.userIds.ana })
	const ana = HOUSEHOLD.members[0]
	const runtime: BackendRuntime = {
		mode: "fake",
		client: fake.client,
		auth: createFakeAuth({
			users: [{ email: ana.email, password: "test-password", name: ana.name }],
			signedInAs: ana.email,
		}),
		chat: createScriptedChat((request) =>
			sseTurn(`t_${request.clientTurnId}`, request.clientTurnId, "", "Nothing was changed."),
		),
		clock: realClock,
		connection: observeConnection(fake.client, { clock: realClock }),
		appOrigins: [],
	}
	const openedAsk: boolean[] = []
	const screen = createScreenContext()
	const runner = createRunner({
		registry: createRegistry([...voiceActions, openAskStandIn(openedAsk)]),
		client: fake.client,
		screen,
		confirm: async () => true,
		navigate: () => {},
		acks: { show() {} },
	})
	const voice = createFakeVoice({ autoStart: true })
	function Providers({ children }: { children: ReactNode }) {
		return (
			<BackendProvider runtime={runtime}>
				<ScreenContextProvider store={screen}>
					<ActionsProvider runner={runner}>{children}</ActionsProvider>
				</ScreenContextProvider>
			</BackendProvider>
		)
	}
	function otherHousehold() {
		const householdId = fake.db.insert("households", { name: "The Allotment", defaultServings: 2 })
		fake.db.insert("householdMembers", { householdId, userId: seeded.userIds.ana, role: "owner" })
		return () => fake.client.mutation(api.householdMembers.setDefaultHousehold, { householdId })
	}
	async function loseHousehold() {
		for (const member of fake.db.all("householdMembers"))
			if (member.userId === seeded.userIds.ana) fake.db.delete(member._id)
		// Any write makes the fake answer its live reads again; this one is refused (no membership).
		await fake.client
			.mutation(api.householdMembers.setDefaultHousehold, { householdId: seeded.householdId })
			.catch(() => {})
	}
	// Any write makes the fake answer its live reads again; this one is refused (not a member).
	const reread = () =>
		fake.client.mutation(api.householdMembers.setDefaultHousehold, { householdId: "nowhere" }).then(
			() => {},
			() => {},
		)
	function holdHousehold() {
		fake.failQuery("households:getHousehold", new Error("Not answered yet"))
		void reread()
		return () => {
			fake.failQuery("households:getHousehold", undefined)
			return reread()
		}
	}
	function slowTalk(acks?: AckSink) {
		const [talk] = voiceActions
		const waiting: Array<() => void> = []
		const slow = {
			...talk,
			load: () => {
				const code = talk.load()
				return new Promise<void>((resolve) => waiting.push(resolve)).then(() => code)
			},
		}
		return {
			runner: createRunner({
				registry: createRegistry([slow]),
				client: fake.client,
				screen: createScreenContext(),
				acks,
			}),
			letIn: () => waiting.shift()?.(),
		}
	}
	async function switchHere() {
		const householdId = fake.db.insert("households", { name: "The Allotment", defaultServings: 2 })
		fake.db.insert("householdMembers", { householdId, userId: seeded.userIds.ana, role: "owner" })
		// Her list shows it first, as it would for her to pick it.
		await reread()
		const release = fake.hold()
		const landed = fake.client.mutation(
			api.householdMembers.setDefaultHousehold,
			{ householdId },
			{
				optimisticUpdate: (store, args) => {
					const ref = api.householdMembers.listHouseholdsForUser
					for (const query of store.getAllQueries(ref)) {
						if (!Array.isArray(query.value)) continue
						store.setQuery(
							ref,
							query.args,
							query.value.map((row) => ({
								...row,
								isDefault: row.householdId === args.householdId,
							})),
						)
					}
				},
			},
		)
		return async () => {
			release()
			await landed
		}
	}
	function offline() {
		fake.setConnection("disconnected")
		return () => fake.setConnection("connected")
	}
	return {
		voice,
		runner,
		runtime,
		openedAsk,
		Providers,
		otherHousehold,
		loseHousehold,
		holdHousehold,
		slowTalk,
		offline,
		switchHere,
		holdWrites: () => fake.hold(),
	}
}
