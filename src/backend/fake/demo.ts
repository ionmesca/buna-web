// The no-backend demo (VITE_FAKE_BACKEND=1, dev and stories only): the fictional household signed in
// as Ana (who claimed this self-hosted install), its Shopping list, a scripted chat and the real
// clock. Never in a production build.
import { HOUSEHOLD, seedHousehold } from "../../../fixtures/household"
import { pickerRecipeFakes, seedPlan } from "../../../fixtures/household/plan"
import { seedClaimedInstance } from "../../../fixtures/household/session"
import { seedShopping } from "../../../fixtures/household/shopping"
import { realClock } from "../clock"
import { observeConnection } from "../query"
import type { BackendRuntime } from "../seams"
import { createFakeBackend } from "./FakeConvexClient"
import { createFakeAuth } from "./fakeAuth"
import { fakeHandlers } from "./handlers"
import { createScriptedChat, sseTurn } from "./scriptedChat"

const DEMO_PASSWORD = "demo-password"

export function createDemoRuntime(): BackendRuntime {
	// The Plan's picker reads stand in until the Library's own recipe fakes are here; theirs win.
	const fake = createFakeBackend({
		latencyMs: 120,
		handlers: { ...pickerRecipeFakes, ...fakeHandlers },
	})
	const household = seedHousehold(fake.db)
	seedClaimedInstance(fake.db, household, { now: Date.now() })
	seedShopping(fake.db, household)
	// The Plan around the local day ("en-CA" formats a date as YYYY-MM-DD).
	seedPlan(fake.db, household, new Date().toLocaleDateString("en-CA"))
	const ana = HOUSEHOLD.members[0]
	return {
		mode: "fake",
		client: fake.client,
		auth: createFakeAuth({
			users: [{ email: ana.email, password: DEMO_PASSWORD, name: ana.name }],
			signedInAs: ana.email,
		}),
		chat: createScriptedChat((request) =>
			sseTurn(
				`demo_${request.clientTurnId}`,
				request.clientTurnId,
				"This is the demo. ",
				"Nothing was changed.",
			),
		),
		clock: realClock,
		connection: observeConnection(fake.client, { clock: realClock }),
		appOrigins: [],
	}
}
