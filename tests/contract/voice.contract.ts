// The voice adapter (src/backend/voice-live.ts) against the local backend's real `agent/live:*`,
// FREE paths only: every start here sends `consent: false`, so the backend's gates refuse it
// before a session row exists or OpenAI is called. A real start is the owner's first call, never
// a test's.
import { afterAll, beforeAll, describe, expect, test } from "vitest"
import { createVoiceBackend } from "@/backend/voice-live"
import { startError } from "@/domains/voice/machine"
import { type ContractApp, contractApp, contractSkipReason } from "./_harness"

const skip = await contractSkipReason()
if (skip) console.info(`voice contract skipped: ${skip}`)

/** What `runVoiceStartGates` answers to `consent: false`: the gates that run before consent, or it. */
const FREE_REFUSALS = ["s2s_disabled", "agent_disabled", "consent_required"]

describe.skipIf(skip !== null)("voice on the local backend (no paid start)", () => {
	let app: ContractApp
	beforeAll(async () => {
		app = await contractApp()
	})
	afterAll(() => app?.close())

	test("a start without consent is refused by a gate, and reads as a known reason", async () => {
		const voice = createVoiceBackend({ client: app.client })
		const answer = await voice.startLiveSession({ sdp: "v=0 contract-offer", consent: false })
		expect(answer.ok).toBe(false)
		if (answer.ok) throw new Error("a start without consent must never open a session")
		expect(FREE_REFUSALS).toContain(answer.error)
		expect(startError(answer.error)).not.toBe("unknown")
	})

	test("an empty offer without consent is refused the same way (the gate runs first)", async () => {
		const voice = createVoiceBackend({ client: app.client })
		const answer = await voice.startLiveSession({ sdp: "", consent: false })
		expect(answer).toMatchObject({ ok: false })
		if (answer.ok) throw new Error("unreachable")
		expect(FREE_REFUSALS).toContain(answer.error)
	})
})
