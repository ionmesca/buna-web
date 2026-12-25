// A call is one person's in one household (docs/decisions/2026-10-04-s9-voice-scope.md): a household switch or a
// sign-out ends it quietly, the way hanging up does. The mic is released, the session closed and
// billed, and nothing the call heard (the reply, the person's words, a late result) reaches the
// next scope. On the fake backend and the fake voice pair: no microphone, no GPT-Live.
import "@/design-system/styles/app.css"
import type { ReactNode } from "react"
import { afterEach, beforeEach, describe, expect, test } from "vitest"
import { render } from "vitest-browser-react"
import { type Ack, useRunAction } from "@/actions"
import { useSession } from "@/backend"
import type { FakeTransport } from "@/backend/fake/voice-transport"
import type { LiveTurn, VoiceAdapters } from "@/backend/voice-live"
import { useHousehold } from "@/domains/household"
import { createVoiceApp, enableVoice, type VoiceApp } from "../../../../fixtures/household/voice"
import { voiceSurface } from "../actions/status"
import type { VoiceTiming } from "../machine"
import { startVoice, voiceController } from "../room"
import { VoiceHost } from "./VoiceHost"

function TalkButton() {
	const talk = useRunAction("talk_to_buna")
	return (
		<button type="button" onClick={() => void talk.run({})}>
			Talk
		</button>
	)
}

function HouseholdName() {
	const household = useHousehold()
	return <p>{household.status === "ready" ? household.data?.name : "loading"}</p>
}

/** Ana in Ana's Kitchen with the voice host up, its calls on `adapters` (the fake pair). */
async function inKitchen(
	app: VoiceApp,
	{
		adapters = app.voice,
		timing,
	}: { adapters?: VoiceAdapters; timing?: Partial<VoiceTiming> } = {},
) {
	const screen = await render(
		<app.Providers>
			<HouseholdName />
			<VoiceHost
				chatOnScreen={false}
				plusOpen={false}
				adapters={adapters}
				{...(timing ? { timing } : {})}
			/>
		</app.Providers>,
	)
	await expect.poll(() => voiceController()).not.toBeNull()
	await expect.element(screen.getByText("Ana's Kitchen")).toBeVisible()
	return screen
}

async function talk(app: VoiceApp) {
	expect(await app.runner.run("talk_to_buna", {}, { source: "pointer" })).toMatchObject({
		ok: true,
	})
}

/** The fake voice pair, its browser microphone prompt waiting for the person until `allow`. */
function heldMic(app: VoiceApp) {
	let allow = () => {}
	const answered = new Promise<void>((resolve) => (allow = resolve))
	const adapters: VoiceAdapters = {
		backend: app.voice.backend,
		makeTransport: () => {
			const transport = app.voice.makeTransport()
			const open = transport.openMic.bind(transport)
			transport.openMic = () => answered.then(open)
			return transport
		},
	}
	return { adapters, allow: () => allow() }
}

const connection = () => voiceController()?.getSnapshot().connection.state
const settle = (ms = 100) => new Promise((resolve) => setTimeout(resolve, ms))

/** The app's shape: the host lives in the signed-in frame, so a sign-out unmounts it. */
function SignedIn({ children }: { children: ReactNode }) {
	return useSession().status === "signedIn" ? children : null
}

/**
 * Ana mid-call: a request of hers is with the agent, she has said more that no request carried,
 * and Buna is replying.
 */
async function anaMidCall(app: VoiceApp, handedBack: string[]) {
	const screen = await render(
		<app.Providers>
			<SignedIn>
				<TalkButton />
				<VoiceHost
					chatOnScreen={false}
					plusOpen={false}
					adapters={app.voice}
					onHandBack={(words) => handedBack.push(words)}
				/>
			</SignedIn>
		</app.Providers>,
	)
	await expect.poll(() => voiceController()).not.toBeNull()
	await screen.getByRole("button", { name: "Talk" }).click()
	await expect.poll(() => voiceSurface.get().status.state).toBe("live")
	const call = app.voice.current()
	if (!call) throw new Error("no transport")
	call.input("Add cherry tomatoes", 0, 600)
	call.delegation("d1", 600)
	await expect.poll(() => app.voice.submits.map((s) => s.delegationId)).toEqual(["d1"])
	call.output("Cherry tomatoes are on your list.", 700, 1400)
	call.outputLevel = 0.3
	await expect.element(screen.getByRole("button", { name: /Open Chat/ })).toBeVisible()
	call.input("And remind me to buy", 1500, 2100)
	return { screen, call }
}

/** What the old household's agent settles after the call is gone. */
const lateResult: LiveTurn = { runId: "run_d1", state: "settled", changes: [], speech: "Done." }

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
	expect(document.querySelector('[role="status"]')?.textContent ?? "").toBe("")
	expect(app.voice.watchedTurns(), "the old request is no longer watched").toEqual([])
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
		const { screen, call } = await anaMidCall(app, handedBack)
		await switchHousehold()
		await endedQuietly(app, call, handedBack)
		// A new call in the new household never hears the old household's late result.
		await screen.getByRole("button", { name: "Talk" }).click()
		await expect.poll(() => voiceSurface.get().status.state).toBe("live")
		const next = app.voice.current()
		if (!next || next === call) throw new Error("no new call")
		app.voice.pushTurn("d1", lateResult)
		await new Promise((resolve) => setTimeout(resolve, 200))
		expect(next.sentOf("session.commentary.append")).toEqual([])
		expect(next.sentOf("session.thinking.append")).toEqual([])
		expect(voiceSurface.get().reply).toBeNull()
	})

	test("signing out (the host unmounts with the signed-in frame) ends the call the same quiet way", async () => {
		const app = createVoiceApp()
		const handedBack: string[] = []
		const { call } = await anaMidCall(app, handedBack)
		await app.runtime.auth.signOut()
		await endedQuietly(app, call, handedBack)
		app.voice.pushTurn("d1", lateResult)
		await new Promise((resolve) => setTimeout(resolve, 200))
		expect(call.sentOf("session.commentary.append")).toEqual([])
	})

	test("losing the last household elsewhere ends the call, the host still mounted", async () => {
		// As on /settings/account, which the session gate keeps for a person with no household.
		const app = createVoiceApp()
		const handedBack: string[] = []
		const { call } = await anaMidCall(app, handedBack)
		await app.loseHousehold()
		await endedQuietly(app, call, handedBack)
		expect(document.querySelector('[role="status"]'), "the host is still mounted").not.toBeNull()
	})

	test("a Talk pressed in one household, its code still loading, never starts in the next", async () => {
		const app = createVoiceApp()
		const switchHousehold = app.otherHousehold()
		const screen = await render(
			<app.Providers>
				<HouseholdName />
				<VoiceHost chatOnScreen={false} plusOpen={false} adapters={app.voice} />
			</app.Providers>,
		)
		await expect.poll(() => voiceController()).not.toBeNull()
		await expect.element(screen.getByText("Ana's Kitchen")).toBeVisible()
		// The Talk handler's code arrives only when let in: a first use on a slow connection.
		const shown: Ack[] = []
		const { runner, letIn } = app.slowTalk({ show: (ack) => shown.push(ack) })
		// Pressed and let in within one household, it starts: the slow code alone stops nothing.
		const first = runner.run("talk_to_buna", {}, { source: "pointer" })
		letIn()
		expect(await first).toMatchObject({ ok: true })
		await expect.poll(() => voiceSurface.get().status.state).toBe("live")
		voiceController()?.stop()
		await expect.poll(() => voiceSurface.get().status.state).toBe("idle")
		const startsBefore = app.voice.starts.length
		const transportsBefore = app.voice.transports.length
		shown.length = 0
		// Pressed in Ana's Kitchen; the household switches before the code arrives.
		const pressed = runner.run("talk_to_buna", {}, { source: "pointer" })
		await switchHousehold()
		await expect.element(screen.getByText("The Allotment")).toBeVisible()
		letIn()
		expect(await pressed).toMatchObject({ ok: false, code: "cancelled", outcome: "not_sent" })
		await new Promise((resolve) => setTimeout(resolve, 100))
		expect(app.voice.transports.length, "the mic never opens").toBe(transportsBefore)
		expect(app.voice.starts.length, "no call starts in the next household").toBe(startsBefore)
		expect(voiceSurface.get()).toMatchObject({
			status: { state: "idle" },
			consentRequested: false,
		})
		expect(shown, "it ends quietly").toEqual([])
	})

	describe("while voice cannot tell whose page this is (a switch can land unseen)", () => {
		test("a Talk whose code arrives then ends quietly, even once the next household answers", async () => {
			const app = createVoiceApp()
			const switchHousehold = app.otherHousehold()
			const screen = await inKitchen(app)
			const shown: Ack[] = []
			const { runner, letIn } = app.slowTalk({ show: (ack) => shown.push(ack) })
			// Pressed in Ana's Kitchen; her household read stops answering and the switch lands then.
			const pressed = runner.run("talk_to_buna", {}, { source: "pointer" })
			const answerHousehold = app.holdHousehold()
			await switchHousehold()
			await expect.element(screen.getByText("loading")).toBeVisible()
			// The code arrives before the new household has answered.
			letIn()
			expect(await pressed).toMatchObject({ ok: false, code: "cancelled", outcome: "not_sent" })
			await answerHousehold()
			await expect.element(screen.getByText("The Allotment")).toBeVisible()
			await settle()
			expect(app.voice.transports, "the mic never opens").toEqual([])
			expect(app.voice.starts, "no call starts in the next household").toEqual([])
			expect(connection()).toBe("idle")
			expect(shown, "it ends quietly").toEqual([])
		})

		test("an open consent question closes and nothing starts", async () => {
			enableVoice({ consented: false })
			const app = createVoiceApp()
			const switchHousehold = app.otherHousehold()
			const screen = await inKitchen(app)
			await talk(app)
			const sheet = screen.getByRole("dialog", { name: "Talking to Buna" })
			await expect.element(sheet).toBeVisible()
			const answerHousehold = app.holdHousehold()
			await switchHousehold()
			await expect.element(screen.getByText("loading")).toBeVisible()
			await expect.element(sheet).not.toBeInTheDocument()
			// A start already on its way (the sheet's Start, a retry) starts nothing either.
			expect(startVoice()).toBe("unready")
			await answerHousehold()
			await expect.element(screen.getByText("The Allotment")).toBeVisible()
			await settle()
			expect(app.voice.transports, "the mic never opens").toEqual([])
			expect(app.voice.starts, "no call starts in the next household").toEqual([])
		})

		test("a start waiting on the microphone never reaches the next household", async () => {
			const app = createVoiceApp()
			const switchHousehold = app.otherHousehold()
			const mic = heldMic(app)
			const screen = await inKitchen(app, { adapters: mic.adapters })
			await talk(app)
			await expect.poll(connection).toBe("requestingMic")
			const answerHousehold = app.holdHousehold()
			await switchHousehold()
			await expect.element(screen.getByText("loading")).toBeVisible()
			// She allows the microphone, and the new household answers only a moment later.
			mic.allow()
			await settle()
			await answerHousehold()
			await expect.element(screen.getByText("The Allotment")).toBeVisible()
			await settle()
			expect(app.voice.starts, "no call starts in the next household").toEqual([])
			expect(
				app.voice.transports.map((t) => t.micOpen),
				"the mic is not left open",
			).toEqual([false])
			expect(connection()).toBe("idle")
		})

		test("a dropped call never rebuilds in the next household", async () => {
			const app = createVoiceApp()
			const switchHousehold = app.otherHousehold()
			const screen = await inKitchen(app)
			await talk(app)
			await expect.poll(connection).toBe("live")
			const answerHousehold = app.holdHousehold()
			await switchHousehold()
			await expect.element(screen.getByText("loading")).toBeVisible()
			app.voice.transports[0]?.drop()
			await settle(600)
			expect(app.voice.starts, "no rebuild while the household is unknown").toHaveLength(1)
			await answerHousehold()
			await expect.element(screen.getByText("The Allotment")).toBeVisible()
			await expect.poll(connection).toBe("idle")
			await settle()
			expect(app.voice.starts, "nor once the next household answers").toHaveLength(1)
		})

		test("a dropped call rebuilds once the same household answers", async () => {
			const app = createVoiceApp()
			const screen = await inKitchen(app)
			await talk(app)
			await expect.poll(connection).toBe("live")
			const answerHousehold = app.holdHousehold()
			await expect.element(screen.getByText("loading")).toBeVisible()
			app.voice.transports[0]?.drop()
			await settle(600)
			expect(app.voice.starts, "the rebuild waits").toHaveLength(1)
			await answerHousehold()
			await expect.element(screen.getByText("Ana's Kitchen")).toBeVisible()
			await expect.poll(() => app.voice.starts).toHaveLength(2)
			expect(app.voice.starts[1]?.replacesSessionRowId, "the same call, rebuilt").toBeTruthy()
			await expect.poll(connection).toBe("live")
		})

		test("leaving the page lets go of a first start that waits, for good", async () => {
			const app = createVoiceApp()
			const mic = heldMic(app)
			const screen = await inKitchen(app, { adapters: mic.adapters })
			await talk(app)
			await expect.poll(connection).toBe("requestingMic")
			const answerHousehold = app.holdHousehold()
			await expect.element(screen.getByText("loading")).toBeVisible()
			// Allowed, the start waits with the microphone held (muted) and no session yet.
			mic.allow()
			await expect.poll(() => app.voice.transports[0]?.micOpen).toBe(true)
			window.dispatchEvent(new Event("pagehide"))
			expect(app.voice.transports[0]?.micOpen, "the mic goes at once").toBe(false)
			// The page stays (or comes back from the cache) and the same household answers.
			await answerHousehold()
			await expect.element(screen.getByText("Ana's Kitchen")).toBeVisible()
			await settle()
			expect(app.voice.starts, "nothing starts without another tap").toEqual([])
			expect(connection()).toBe("idle")
		})

		test("leaving the page lets go of a rebuild that waits, for good", async () => {
			const app = createVoiceApp()
			const screen = await inKitchen(app)
			await talk(app)
			await expect.poll(connection).toBe("live")
			const answerHousehold = app.holdHousehold()
			await expect.element(screen.getByText("loading")).toBeVisible()
			app.voice.transports[0]?.drop()
			await expect.poll(() => app.voice.transports[1]?.micOpen).toBe(true)
			window.dispatchEvent(new Event("pagehide"))
			expect(app.voice.transports[1]?.micOpen, "the mic goes at once").toBe(false)
			await answerHousehold()
			await expect.element(screen.getByText("Ana's Kitchen")).toBeVisible()
			await settle()
			expect(app.voice.starts, "no rebuild without another tap").toHaveLength(1)
			expect(connection()).toBe("idle")
		})

		test("leaving the page between rebuild attempts stops the next one", async () => {
			const app = createVoiceApp()
			// A short wait for the household, a long pause before the next attempt.
			const screen = await inKitchen(app, {
				timing: { sessionReadyTimeout: 150, reconnectDelay: 600 },
			})
			await talk(app)
			await expect.poll(connection).toBe("live")
			const answerHousehold = app.holdHousehold()
			await expect.element(screen.getByText("loading")).toBeVisible()
			app.voice.transports[0]?.drop()
			// The rebuild's wait runs out; the next attempt is due after the pause.
			await expect.poll(() => app.voice.transports[1]?.closed).toBe(true)
			window.dispatchEvent(new Event("pagehide"))
			await answerHousehold()
			await expect.element(screen.getByText("Ana's Kitchen")).toBeVisible()
			await settle(900)
			expect(app.voice.transports, "no next attempt").toHaveLength(2)
			expect(app.voice.starts, "no rebuild without another tap").toHaveLength(1)
			expect(connection()).toBe("idle")
		})

		test("a switch made here and still on its way holds back a Talk pressed before it", async () => {
			const app = createVoiceApp()
			const screen = await inKitchen(app)
			const { runner, letIn } = app.slowTalk()
			const pressed = runner.run("talk_to_buna", {}, { source: "pointer" })
			// She makes The Allotment her default here: the Default flag moves at once, the write is
			// on its way, and the household on screen is still Ana's Kitchen.
			const land = await app.switchHere()
			letIn()
			expect(await pressed).toMatchObject({ ok: false, outcome: "not_sent" })
			await land()
			await expect.element(screen.getByText("The Allotment")).toBeVisible()
			await settle()
			expect(app.voice.transports, "the mic never opens").toEqual([])
			expect(app.voice.starts, "no call starts in the next household").toEqual([])
		})

		test("any write from here that moves the household holds back a start until it lands", async () => {
			const app = createVoiceApp()
			// A switch with no Default flag to move first, as joining or leaving a household is.
			const switchHousehold = app.otherHousehold()
			const screen = await inKitchen(app)
			const { runner, letIn } = app.slowTalk()
			const pressed = runner.run("talk_to_buna", {}, { source: "pointer" })
			const land = app.holdWrites()
			const switched = switchHousehold()
			letIn()
			expect(await pressed).toMatchObject({ ok: true })
			// The call gets as far as the microphone; its start request waits for the write.
			await expect.poll(() => app.voice.transports[0]?.micOpen).toBe(true)
			await settle()
			expect(app.voice.starts, "nothing sent while the write is on its way").toEqual([])
			land()
			await switched
			await expect.element(screen.getByText("The Allotment")).toBeVisible()
			await expect.poll(connection).toBe("idle")
			await settle()
			expect(app.voice.starts, "no call starts in the next household").toEqual([])
			expect(
				app.voice.transports.map((t) => t.micOpen),
				"the mic is let go",
			).toEqual([false])
		})

		test("offline, nothing goes to wait in the queue for whichever household is current on return", async () => {
			const app = createVoiceApp()
			await inKitchen(app)
			// Talk while the connection is down answers as still loading.
			let online = app.offline()
			expect(await app.runner.run("talk_to_buna", {}, { source: "pointer" })).toMatchObject({
				ok: false,
				code: "voice_unready",
			})
			online()
			await settle()
			expect(app.voice.starts, "nothing was queued").toEqual([])
			// A live call that drops while the connection is down rebuilds once it is back.
			await talk(app)
			await expect.poll(connection).toBe("live")
			online = app.offline()
			app.voice.transports[0]?.drop()
			await settle(300)
			expect(app.voice.starts, "the rebuild waits for the connection").toHaveLength(1)
			online()
			await expect.poll(() => app.voice.starts).toHaveLength(2)
			await expect.poll(connection).toBe("live")
		})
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
