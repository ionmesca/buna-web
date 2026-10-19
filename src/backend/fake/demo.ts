// The no-backend demo (VITE_FAKE_BACKEND=1, dev and stories only): the fictional household signed in
// as Ana (who claimed this self-hosted install), its Shopping list and Library, its chat (two
// sittings, and a scripted model whose turns persist and undo like the backend's), and the real
// clock. Never in a production build.
import { HOUSEHOLD, seedHousehold } from "../../../fixtures/household"
import { demoReply, scriptedTurns, seedChat } from "../../../fixtures/household/chat"
import { seedLibrary } from "../../../fixtures/household/library"
import { pickerRecipeFakes, seedPlan } from "../../../fixtures/household/plan"
import { seedClaimedInstance } from "../../../fixtures/household/session"
import { seedShopping } from "../../../fixtures/household/shopping"
import { realClock } from "../clock"
import { observeConnection } from "../query"
import type { BackendRuntime } from "../seams"
import { createFakeBackend } from "./FakeConvexClient"
import { createFakeAuth } from "./fakeAuth"
import { fakeHandlers } from "./handlers"
import { createFakePhotos } from "./photos"
import { createScriptedChat } from "./scriptedChat"

const DEMO_PASSWORD = "demo-password"
const HOUR = 3_600_000

export function createDemoRuntime(): BackendRuntime {
	// The Plan's picker reads stand in until the Library's own recipe fakes are here; theirs win.
	const fake = createFakeBackend({
		latencyMs: 120,
		handlers: { ...pickerRecipeFakes, ...fakeHandlers },
	})
	const household = seedHousehold(fake.db)
	seedClaimedInstance(fake.db, household, { now: Date.now() })
	seedShopping(fake.db, household)
	seedLibrary(fake.db, household)
	// The Plan around the local day ("en-CA" formats a date as YYYY-MM-DD).
	seedPlan(fake.db, household, new Date().toLocaleDateString("en-CA"))
	// Anchored to the hour, so a reload reseeds the same times and the room's New chat cut (kept
	// across reloads, docs/decisions/2026-10-04-s8-new-chat-cut.md) still covers the whole thread.
	seedChat(fake.db, household, Math.floor(Date.now() / HOUR) * HOUR)
	const ana = HOUSEHOLD.members[0]
	return {
		mode: "fake",
		client: fake.client,
		auth: createFakeAuth({
			users: [{ email: ana.email, password: DEMO_PASSWORD, name: ana.name }],
			signedInAs: ana.email,
		}),
		chat: createScriptedChat(scriptedTurns(fake.client, demoReply), {
			photos: createFakePhotos(fake.db),
		}),
		clock: realClock,
		connection: observeConnection(fake.client, { clock: realClock }),
		appOrigins: [],
	}
}
