// Voice's surfaces on the fake backend and the fake voice pair (no microphone, no GPT-Live, no
// Convex): consent, a call off Chat (face, capsule, Open chat), the Chat pill (mute, silence, end),
// failures, the kill switch, reduced motion, and the hidden-page rule on touch devices.
import "@/design-system/styles/app.css"
import { StrictMode } from "react"
import { afterEach, beforeEach, describe, expect, test } from "vitest"
import { cdp } from "vitest/browser"
import { render } from "vitest-browser-react"
import { useRunAction } from "@/actions"
import { createVoiceApp, enableVoice, type VoiceApp } from "../../../../fixtures/household/voice"
import { voiceSurface } from "../actions/status"
import { BACKGROUND_END_NOTE, voiceController } from "../room"
import { VoiceFace } from "./VoiceFace"
import { VoiceHost } from "./VoiceHost"
import { VoicePill } from "./VoicePill"

function TalkButton() {
	const talk = useRunAction("talk_to_buna")
	return (
		<button type="button" onClick={() => void talk.run({})}>
			Talk
		</button>
	)
}

function Surfaces({ app, chat = false }: { app: VoiceApp; chat?: boolean }) {
	return (
		<app.Providers>
			<TalkButton />
			<div data-testid="face" className="grid size-14 place-items-center">
				<VoiceFace size={56} />
			</div>
			{chat ? <VoicePill /> : null}
			<VoiceHost chatOnScreen={chat} plusOpen={false} adapters={app.voice} />
		</app.Providers>
	)
}

async function bound() {
	await expect.poll(() => voiceController()).not.toBeNull()
}

afterEach(() => {
	voiceController()?.stop()
	voiceSurface.reset()
})

describe("voice consent", () => {
	beforeEach(() => enableVoice({ consented: false }))

	test("the first start asks first, in native words; Not now starts nothing", async () => {
		const app = createVoiceApp()
		const screen = await render(<Surfaces app={app} />)
		await bound()
		await screen.getByRole("button", { name: "Talk" }).click()
		const sheet = screen.getByRole("dialog", { name: "Talking to Buna" })
		await expect.element(sheet).toBeVisible()
		await expect
			.element(
				sheet.getByText(
					"Buna sends what you say to OpenAI. It listens, works out what you need, and speaks back.",
				),
			)
			.toBeVisible()
		await expect
			.element(sheet.getByText("Buna doesn't keep recordings of your voice."))
			.toBeVisible()
		await expect
			.element(
				sheet.getByText(
					"What you say and what Buna says back are saved to your household chat, so Buna remembers.",
				),
			)
			.toBeVisible()
		await expect
			.element(sheet.getByRole("link", { name: "Read our Privacy Policy" }))
			.toHaveAttribute("href", "https://heybuna.com/privacy")
		await sheet.getByRole("button", { name: "Not now" }).click()
		await expect.element(sheet).not.toBeInTheDocument()
		expect(app.voice.starts).toEqual([])
		expect(localStorage.getItem("buna.voice.consent.acceptedAt")).toBeNull()
	})

	test("Start talking records consent and starts the call with consent: true", async () => {
		const app = createVoiceApp()
		const screen = await render(<Surfaces app={app} />)
		await bound()
		await screen.getByRole("button", { name: "Talk" }).click()
		await screen.getByRole("button", { name: "Start talking" }).click()
		await expect.poll(() => app.voice.starts.length).toBe(1)
		expect(app.voice.starts[0]?.consent).toBe(true)
		expect(localStorage.getItem("buna.voice.consent.acceptedAt")).not.toBeNull()
		await expect.poll(() => voiceSurface.get().status.state).toBe("live")
	})
})

describe("a call off Chat", () => {
	beforeEach(() => enableVoice({ consented: true }))

	test("listening, working, then the reply in the capsule; Open chat opens Ask", async () => {
		const app = createVoiceApp()
		const screen = await render(<Surfaces app={app} />)
		await bound()
		await screen.getByRole("button", { name: "Talk" }).click()
		await expect.poll(() => faceReading()).toBe("listening")
		const call = app.voice.current()
		if (!call) throw new Error("no transport")
		call.input("Add cherry tomatoes", 0, 900)
		call.delegation("d1", 900)
		await expect.poll(() => app.voice.submits.length, { timeout: 3000 }).toBe(1)
		app.voice.pushTurn("d1", { runId: "run_d1", state: "running", changes: [] })
		await expect.poll(() => faceReading(), { timeout: 3000 }).toBe("working")
		call.outputLevel = 0.3
		call.output("Cherry tomatoes are on your list.", 1000, 2400)
		await expect.poll(() => faceReading()).toBe("speaking")
		const capsule = screen.getByRole("button", { name: /Open chat/ })
		await expect.element(capsule).toBeVisible()
		await expect
			.poll(() => voiceSurface.get().reply ?? "", { timeout: 4000 })
			.toContain("Cherry tomatoes are on your list.")
		await expect.element(screen.getByRole("status")).toBeEmptyDOMElement()
		await capsule.click()
		expect(app.openedAsk).toEqual([true])
	})

	test("a refused microphone shows the settings glyph and Allow microphone with Try again", async () => {
		const app = createVoiceApp()
		app.voice.script.micProblem = "micBlocked"
		const screen = await render(<Surfaces app={app} />)
		await bound()
		await screen.getByRole("button", { name: "Talk" }).click()
		await expect
			.element(screen.getByRole("button", { name: /Allow microphone.*Try again/ }))
			.toBeVisible()
		await expect.element(screen.getByRole("status")).toHaveTextContent("Allow microphone")
		expect(app.voice.starts).toEqual([])
		app.voice.script.micProblem = undefined
		await screen.getByRole("button", { name: /Try again/ }).click()
		await expect.poll(() => voiceSurface.get().status.state).toBe("live")
	})

	test("a household without voice reads as not enabled, with no retry; Dismiss clears it", async () => {
		const app = createVoiceApp()
		app.voice.startAnswers.push({ ok: false, error: "s2s_disabled" })
		const screen = await render(<Surfaces app={app} />)
		await bound()
		await screen.getByRole("button", { name: "Talk" }).click()
		const reason = "Voice isn't enabled for this household yet."
		await expect.element(screen.getByText(reason, { exact: true }).first()).toBeVisible()
		await expect.element(screen.getByRole("status")).toHaveTextContent(reason)
		await expect.element(screen.getByRole("button", { name: /Try again/ })).not.toBeInTheDocument()
		await screen.getByRole("button", { name: "Dismiss" }).click()
		await expect.poll(() => voiceSurface.get().status.state).toBe("idle")
	})
})

describe("the Chat pill", () => {
	beforeEach(() => enableVoice({ consented: true }))

	test("mute, tap to silence, and the ✕ that ends the call and sends the final bill", async () => {
		const app = createVoiceApp()
		const screen = await render(<Surfaces app={app} chat />)
		await bound()
		await screen.getByRole("button", { name: "Talk" }).click()
		await expect.element(screen.getByText("Listening…")).toBeVisible()
		await expect.element(screen.getByRole("button", { name: /Open chat/ })).not.toBeInTheDocument()
		await screen.getByRole("button", { name: "Mute microphone" }).click()
		await expect
			.element(screen.getByRole("button", { name: "Unmute microphone" }))
			.toHaveAttribute("aria-pressed", "true")
		expect(app.voice.current()?.muted).toBe(true)
		await screen.getByRole("button", { name: "Unmute microphone" }).click()
		const call = app.voice.current()
		if (!call) throw new Error("no transport")
		call.outputLevel = 0.3
		call.output("Here is the plan for tonight.", 0, 1500)
		await screen.getByRole("button", { name: "Stop Buna talking" }).click()
		await expect.poll(() => call.remoteAudio).toBe(false)
		await expect.element(screen.getByText("Buna stopped. Listening…")).toBeVisible()
		await screen.getByRole("button", { name: "End voice session" }).click()
		await expect.poll(() => app.voice.usage.some((u) => u.final), { timeout: 5000 }).toBe(true)
		await expect.poll(() => voiceSurface.get().status.state, { timeout: 5000 }).toBe("idle")
	})
})

describe("in Chat, and under StrictMode", () => {
	beforeEach(() => enableVoice({ consented: true }))

	test("a call that ended in the background still says so in Chat, and is announced", async () => {
		const app = createVoiceApp()
		const screen = await render(<Surfaces app={app} chat />)
		await bound()
		voiceSurface.set({ notice: BACKGROUND_END_NOTE })
		await expect
			.element(screen.getByText(BACKGROUND_END_NOTE, { exact: true }).first())
			.toBeVisible()
		await expect.element(screen.getByRole("status")).toHaveTextContent(BACKGROUND_END_NOTE)
		await expect.element(screen.getByRole("button", { name: /Open chat/ })).not.toBeInTheDocument()
		await screen.getByRole("button", { name: "Dismiss" }).click()
		expect(voiceSurface.get().notice).toBeNull()
	})

	test("StrictMode's mount, cleanup and mount leaves one bound controller", async () => {
		const app = createVoiceApp()
		const screen = await render(
			<StrictMode>
				<Surfaces app={app} />
			</StrictMode>,
		)
		await bound()
		await new Promise((resolve) => setTimeout(resolve, 50))
		expect(voiceController()).not.toBeNull()
		await screen.getByRole("button", { name: "Talk" }).click()
		await expect.poll(() => app.voice.starts.length).toBe(1)
	})
})

describe("switches and modes", () => {
	test("voice off for the build: Talk to Buna refuses and nothing binds", async () => {
		enableVoice({ consented: true })
		window.BUNA_CONFIG = { voice: "off", convexUrl: "http://127.0.0.1:3210" }
		const app = createVoiceApp()
		const result = await app.runner.run("talk_to_buna", {}, { source: "pointer" })
		expect(result).toMatchObject({ ok: false, code: "unavailable", outcome: "not_sent" })
		expect(app.voice.starts).toEqual([])
	})

	test("reduced motion: the face is the still waveform glyph", async () => {
		enableVoice({ consented: true })
		await cdp().send("Emulation.setEmulatedMedia", {
			features: [{ name: "prefers-reduced-motion", value: "reduce" }],
		})
		try {
			const app = createVoiceApp()
			const screen = await render(<Surfaces app={app} />)
			await bound()
			await screen.getByRole("button", { name: "Talk" }).click()
			await expect.poll(() => faceReading()).toBe("listening")
			const face = screen.getByTestId("face").element()
			expect(face.querySelector('svg[data-icon="voice"]')).not.toBeNull()
		} finally {
			await cdp().send("Emulation.setEmulatedMedia", { features: [] })
		}
	})
})

function faceReading(): string | null {
	const face = document.querySelector("[data-testid='face'] [data-voice-face]")
	if (face) return face.getAttribute("data-voice-face")
	const glyph = document.querySelector("[data-testid='face'] svg")
	return glyph ? `glyph:${glyph.getAttribute("data-icon")}` : null
}
