// A whole Chat world on the fake backend, for Chat's browser tests and shots: Ana's Kitchen with
// its chat seeded (or empty), a scripted model that plays replies through the real stream parser
// and persists them like the backend's chat worker, the app's real runner and catalogue, and the
// providers a Chat surface needs. Nothing here reaches a network. The Chat package owns this file.
import type { ReactNode } from "react"
import {
	type Ack,
	ActionsProvider,
	createRegistry,
	createRunner,
	type Runner,
} from "../../src/actions"
import { registry } from "../../src/app/catalog"
import { BackendProvider, type BackendRuntime, type ChatTransport } from "../../src/backend"
import {
	createFakeBackend,
	createFakeClock,
	createFakePhotos,
	createScriptedChat,
	FAKE_NOW,
	type FakeBackend,
	type FakePhotos,
} from "../../src/backend/fake"
import { createFakeAuth } from "../../src/backend/fake/fakeAuth"
import { observeConnection } from "../../src/backend/query"
import {
	createScreenContext,
	ScreenContextProvider,
	type ScreenContextStore,
} from "../../src/context"
import { type ScriptedReply, type SeededChat, scriptedTurns, seedChat } from "./chat"
import { HOUSEHOLD, type SeededHousehold, seedHousehold } from "./index"

/** `transport`, whose requests leave only once `until` settles (none: at once). */
function heldTransport(transport: ChatTransport, until?: Promise<unknown>): ChatTransport {
	if (!until) return transport
	return {
		...transport,
		send: (request, options) => until.then(() => transport.send(request, options)),
	}
}

/** `loading`, handed over only once `until` settles. */
const held = <T,>(loading: Promise<T>, until: Promise<unknown>): Promise<T> =>
	Promise.all([loading, until]).then(([loaded]) => loaded)

export interface ChatWorldOptions {
	/** Seed the two sittings (default true); false is a household that never chatted. */
	seed?: boolean
	/** The scripted model's answers, in order. */
	replies?: ScriptedReply[]
	/** Replace the scripted model (a stream that never ends, a refusal). */
	transport?: ChatTransport
	/**
	 * The scripted model's requests leave only once this settles, as the real transport's wait for
	 * the session token on a fresh load (a send let go meanwhile never leaves).
	 */
	holdTransport?: Promise<unknown>
	/** getChatStatus's answer (default on and allowed). */
	status?: { enabled: boolean; entitlement: Record<string, unknown> | null }
	/** Proactive nudges for the empty room. */
	signals?: Array<{ id: string; kind: string; message: string; suggestedPrompt: string }>
	/** Where in-app links go (default: recorded, not followed). */
	navigate?: (to: string) => void
	/** These actions' code starts loading at once but arrives only once `until` settles (a slow first use). */
	holdLoads?: { actions: string[]; until: Promise<unknown> }
}

export interface ChatWorld {
	fake: FakeBackend
	runtime: BackendRuntime
	runner: Runner
	screen: ScreenContextStore
	seeded: SeededChat | null
	household: SeededHousehold
	/** The fake photo routes the scripted model's turns carry photos through. */
	photos: FakePhotos
	/** What the runner acknowledged, in order (the shell's toasts). */
	acks: Ack[]
	/** Settles once every scripted turn so far has been persisted. */
	settle(): Promise<void>
	wrap(children: ReactNode): ReactNode
}

export function chatWorld(options: ChatWorldOptions = {}): ChatWorld {
	const fake = createFakeBackend({ now: () => FAKE_NOW })
	const household = seedHousehold(fake.db)
	const seeded = options.seed === false ? null : seedChat(fake.db, household, FAKE_NOW)
	if (options.status) fake.db.insert("chatStatus", options.status)
	for (const signal of options.signals ?? []) fake.db.insert("proactiveSignals", signal)
	const script = scriptedTurns(fake.client, options.replies ?? [])
	const photos = createFakePhotos(fake.db)
	const clock = createFakeClock(FAKE_NOW)
	const runtime: BackendRuntime = {
		mode: "fake",
		client: fake.client,
		// Ana is signed in; anyone in the household can sign in after her (password "test-only").
		auth: createFakeAuth({
			users: HOUSEHOLD.members.map((m) => ({
				email: m.email,
				password: "test-only",
				name: m.name,
			})),
			signedInAs: HOUSEHOLD.members[0].email,
		}),
		chat:
			options.transport ??
			heldTransport(createScriptedChat(script, { photos }), options.holdTransport),
		clock,
		connection: observeConnection(fake.client, { clock }),
		appOrigins: [],
	}
	const screen = createScreenContext()
	const acks: Ack[] = []
	const { holdLoads } = options
	const runner = createRunner({
		registry: holdLoads
			? createRegistry(
					registry
						.list()
						.map((def) =>
							holdLoads.actions.includes(def.name)
								? { ...def, load: () => held(def.load(), holdLoads.until) }
								: def,
						),
				)
			: registry,
		client: fake.client,
		screen,
		clock,
		chatMounted: () => true,
		acks: { show: (ack) => void acks.push(ack) },
		navigate: options.navigate ?? (() => {}),
	})
	return {
		fake,
		runtime,
		runner,
		screen,
		seeded,
		household,
		photos,
		acks,
		async settle() {
			await Promise.all(script.persisted)
			await fake.settle()
		},
		wrap: (children) => (
			<BackendProvider runtime={runtime}>
				<ScreenContextProvider store={screen}>
					<ActionsProvider runner={runner}>{children}</ActionsProvider>
				</ScreenContextProvider>
			</BackendProvider>
		),
	}
}
