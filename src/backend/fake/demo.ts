// The no-backend demo (VITE_FAKE_BACKEND=1, dev and stories only): the fictional household signed in
// as Ana (who claimed this self-hosted install), its Shopping list, its chat (two sittings, and a
// scripted model whose turns persist and undo like the backend's), and the real clock. Never in a
// production build.
import { HOUSEHOLD, seedHousehold } from "../../../fixtures/household"
import { demoReply, scriptedTurns, seedChat } from "../../../fixtures/household/chat"
import { seedClaimedInstance } from "../../../fixtures/household/session"
import { seedShopping } from "../../../fixtures/household/shopping"
import { realClock } from "../clock"
import { observeConnection } from "../query"
import type { BackendRuntime } from "../seams"
import { createFakeBackend } from "./FakeConvexClient"
import { createFakeAuth } from "./fakeAuth"
import { createScriptedChat } from "./scriptedChat"

const DEMO_PASSWORD = "demo-password"

export function createDemoRuntime(): BackendRuntime {
	const fake = createFakeBackend({ latencyMs: 120 })
	const household = seedHousehold(fake.db)
	seedClaimedInstance(fake.db, household, { now: Date.now() })
	seedShopping(fake.db, household)
	seedChat(fake.db, household, Date.now())
	const ana = HOUSEHOLD.members[0]
	return {
		mode: "fake",
		client: fake.client,
		auth: createFakeAuth({
			users: [{ email: ana.email, password: DEMO_PASSWORD, name: ana.name }],
			signedInAs: ana.email,
		}),
		chat: createScriptedChat(scriptedTurns(fake.client, demoReply)),
		clock: realClock,
		connection: observeConnection(fake.client, { clock: realClock }),
		appOrigins: [],
	}
}
