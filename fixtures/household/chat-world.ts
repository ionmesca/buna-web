// A whole Chat world on the fake backend, for Chat's browser tests and shots: Ana's Kitchen with
// its chat seeded (or empty), a scripted model that plays replies through the real stream parser
// and persists them like the backend's chat worker, the app's real runner and catalogue, and the
// providers a Chat surface needs. Nothing here reaches a network. The Chat package owns this file.
import { createElement, type ReactNode } from "react"
import { ActionsProvider, createRunner, type Runner } from "../../src/actions"
import { registry } from "../../src/app/catalog"
import { BackendProvider, type BackendRuntime, type ChatTransport } from "../../src/backend"
import {
	createFakeBackend,
	createFakeClock,
	createScriptedChat,
	FAKE_NOW,
	type FakeBackend,
} from "../../src/backend/fake"
import { createFakeAuth } from "../../src/backend/fake/fakeAuth"
import { observeConnection } from "../../src/backend/query"
import {
	createScreenContext,
	ScreenContextProvider,
	type ScreenContextStore,
} from "../../src/context"
import { type ScriptedReply, type SeededChat, scriptedTurns, seedChat } from "./chat"
import { HOUSEHOLD, seedHousehold } from "./index"

export interface ChatWorldOptions {
	/** Seed the two sittings (default true); false is a household that never chatted. */
	seed?: boolean
	/** The scripted model's answers, in order. */
	replies?: ScriptedReply[]
	/** Replace the scripted model (a stream that never ends, a refusal). */
	transport?: ChatTransport
	/** getChatStatus's answer (default on and allowed). */
	status?: { enabled: boolean; entitlement: Record<string, unknown> | null }
	/** Proactive nudges for the empty room. */
	signals?: Array<{ id: string; kind: string; message: string; suggestedPrompt: string }>
	/** Where in-app links go (default: recorded, not followed). */
	navigate?: (to: string) => void
}

export interface ChatWorld {
	fake: FakeBackend
	runtime: BackendRuntime
	runner: Runner
	screen: ScreenContextStore
	seeded: SeededChat | null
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
	const clock = createFakeClock(FAKE_NOW)
	const ana = HOUSEHOLD.members[0]
	const runtime: BackendRuntime = {
		mode: "fake",
		client: fake.client,
		auth: createFakeAuth({
			users: [{ email: ana.email, password: "test-only", name: ana.name }],
			signedInAs: ana.email,
		}),
		chat: options.transport ?? createScriptedChat(script),
		clock,
		connection: observeConnection(fake.client, { clock }),
		appOrigins: [],
	}
	const screen = createScreenContext()
	const runner = createRunner({
		registry,
		client: fake.client,
		screen,
		clock,
		chatMounted: () => true,
		navigate: options.navigate ?? (() => {}),
	})
	return {
		fake,
		runtime,
		runner,
		screen,
		seeded,
		async settle() {
			await Promise.all(script.persisted)
			await fake.settle()
		},
		wrap: (children) =>
			createElement(BackendProvider, {
				runtime,
				children: createElement(ScreenContextProvider, {
					store: screen,
					children: createElement(ActionsProvider, { runner, children }),
				}),
			}),
	}
}
