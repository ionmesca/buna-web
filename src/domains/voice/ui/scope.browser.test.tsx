// A call is one person's in one household (Lead ruling 2026-10-04): a household switch or a
// sign-out ends it quietly, the way hanging up does. The mic is released, the session closed and
// billed, and nothing the call heard (the reply, the person's words, a late result) reaches the
// next scope. On the fake backend and the fake voice pair: no microphone, no GPT-Live.
import "@/design-system/styles/app.css"
import { afterEach, beforeEach, describe, expect, test } from "vitest"
import { render } from "vitest-browser-react"
import { useRunAction } from "@/actions"
import type { FakeTransport } from "@/backend/fake/voice-transport"
import { createVoiceApp, enableVoice, type VoiceApp } from "../../../../fixtures/household/voice"
import { voiceSurface } from "../actions/status"
import { voiceController } from "../room"
import { VoiceHost } from "./VoiceHost"

function TalkButton() {
	const talk = useRunAction("talk_to_buna")
	return (
		<button type="button" onClick={() => void talk.run({})}>
			Talk
		</button>
	)
}

/** Ana mid-call: she has said something no request carried yet, and Buna is replying. */
async function anaMidCall(app: VoiceApp, handedBack: string[]) {
	const screen = await render(
		<app.Providers>
			<TalkButton />
			<VoiceHost
				chatOnScreen={false}
				plusOpen={false}
				adapters={app.voice}
				onHandBack={(words) => handedBack.push(words)}
			/>
		</app.Providers>,
	)
	await expect.poll(() => voiceController()).not.toBeNull()
	await screen.getByRole("button", { name: "Talk" }).click()
	await expect.poll(() => voiceSurface.get().status.state).toBe("live")
	const call = app.voice.current()
	if (!call) throw new Error("no transport")
	call.output("Cherry tomatoes are on your list.", 0, 800)
	call.outputLevel = 0.3
	await expect.element(screen.getByRole("button", { name: /Open chat/ })).toBeVisible()
	call.input("And remind me to buy", 900, 1500)
	return { screen, call }
}

/** The call ended as a hang-up does, quietly, and left nothing behind. */
async function endedQuietly(app: VoiceApp, call: FakeTransport, handedBack: string[]) {
	await expect.poll(() => voiceSurface.get().status.state).toBe("idle")
	expect(call.micOpen, "the mic is released").toBe(false)
	expect(call.sentOf("session.close"), "the session is hung up").toHaveLength(1)
	call.serverClosed("close_requested", 7)
	await expect
		.poll(() => app.voice.usage.find((u) => u.final))
		.toMatchObject({ seconds: 7, endReason: "user_stop" })
	expect(call.closed).toBe(true)
	expect(handedBack, "no words go to the next scope's draft").toEqual([])
	expect(voiceSurface.get()).toMatchObject({ reply: null, notice: null, consentRequested: false })
	expect(document.querySelector("[data-voice-capsule]"), "no capsule, no toast").toBeNull()
	expect(document.querySelector('[role="status"]')?.textContent).toBe("")
	// A result the old household's agent settles later is not spoken into the new scope.
	app.voice.pushTurn("d1", { runId: "r", state: "settled", changes: [], speech: "Done." })
	await new Promise((resolve) => setTimeout(resolve, 100))
	expect(call.sentOf("session.commentary.append")).toEqual([])
	expect(voiceSurface.get().reply).toBeNull()
}

afterEach(() => {
	voiceController()?.stop()
	voiceSurface.reset()
})

describe("a call belongs to one person in one household", () => {
	beforeEach(() => enableVoice({ consented: true }))

	test("switching household ends the call quietly; nothing it heard follows", async () => {
		const app = createVoiceApp()
		const handedBack: string[] = []
		const switchHousehold = app.otherHousehold()
		const { call } = await anaMidCall(app, handedBack)
		call.delegation("d1", 1500)
		await switchHousehold()
		await endedQuietly(app, call, handedBack)
	})

	test("signing out ends the call the same quiet way", async () => {
		const app = createVoiceApp()
		const handedBack: string[] = []
		const { call } = await anaMidCall(app, handedBack)
		call.delegation("d1", 1500)
		await app.runtime.auth.signOut()
		await endedQuietly(app, call, handedBack)
	})

	test("an unanswered consent question is not left for whoever comes next", async () => {
		enableVoice({ consented: false })
		const app = createVoiceApp()
		const switchHousehold = app.otherHousehold()
		const screen = await render(
			<app.Providers>
				<TalkButton />
				<VoiceHost chatOnScreen={false} plusOpen={false} adapters={app.voice} />
			</app.Providers>,
		)
		await expect.poll(() => voiceController()).not.toBeNull()
		await screen.getByRole("button", { name: "Talk" }).click()
		await expect.element(screen.getByRole("dialog", { name: "Talking to Buna" })).toBeVisible()
		await switchHousehold()
		await expect.poll(() => voiceSurface.get().consentRequested).toBe(false)
		expect(app.voice.starts).toEqual([])
	})
})
