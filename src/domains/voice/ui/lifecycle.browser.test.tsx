// The page rules (plan 1.9): the glow draws at most 30 times a second and stops while the page is
// hidden; on a touch device a call ends after 2 s hidden, with the usage report and the note; a
// desktop keeps its call across tabs; leaving the page closes the session and bills by keepalive.
import "@/design-system/styles/app.css"
import { useRef } from "react"
import { afterEach, describe, expect, test } from "vitest"
import { render } from "vitest-browser-react"
import { createFakeClock } from "@/backend/fake"
import { createVoiceApp, enableVoice } from "../../../../fixtures/household/voice"
import { voiceSurface } from "../actions/status"
import {
	BACKGROUND_END_NOTE,
	bindVoice,
	enterVoiceScope,
	HIDDEN_GRACE_MS,
	startVoice,
	voiceController,
} from "../room"
import { MAX_FPS, useCanvasLoop } from "./canvas"

function setHidden(hidden: boolean) {
	Object.defineProperty(document, "visibilityState", {
		configurable: true,
		get: () => (hidden ? "hidden" : "visible"),
	})
	document.dispatchEvent(new Event("visibilitychange"))
}

const unbinds: Array<() => void> = []
afterEach(() => {
	setHidden(false)
	for (const unbind of unbinds.splice(0)) unbind()
	voiceSurface.reset()
})

function Counter({ frames }: { frames: number[] }) {
	const ref = useRef<HTMLCanvasElement>(null)
	useCanvasLoop(ref, ({ t }) => frames.push(t), { running: true, still: false })
	return <canvas ref={ref} width={10} height={10} />
}

describe("the glow loop", () => {
	test("at most 30 frames a second, none while the page is hidden", async () => {
		const frames: number[] = []
		const from = performance.now()
		await render(<Counter frames={frames} />)
		// A busy machine draws fewer frames, so the time they took is measured, not assumed.
		await expect.poll(() => frames.length, { timeout: 5000 }).toBeGreaterThan(20)
		const seconds = (performance.now() - from) / 1000
		// The loop lets a frame come 1 ms early, so its cap is just under 31; two are drawn as it starts.
		expect(frames.length).toBeLessThanOrEqual((MAX_FPS + 1) * seconds + 2)
		setHidden(true)
		const hiddenAt = frames.length
		await new Promise((resolve) => setTimeout(resolve, 400))
		expect(frames.length).toBe(hiddenAt)
		setHidden(false)
		await expect.poll(() => frames.length).toBeGreaterThan(hiddenAt)
	})
})

async function liveCall(touch: boolean) {
	enableVoice({ consented: true })
	const app = createVoiceApp()
	const clock = createFakeClock()
	const runtime = { ...app.runtime, clock }
	unbinds.push(await bindVoice(runtime, { touch, adapters: app.voice }))
	// Whose page this is, as the host would report it (this suite binds the room without one).
	enterVoiceScope({ user: "ana", household: "kitchen" })
	expect(startVoice()).toBe("started")
	await expect.poll(() => voiceSurface.get().status.state).toBe("live")
	return { app, clock }
}

describe("a hidden page", () => {
	test("on a touch device the call ends after 2 s hidden, billed, with the note", async () => {
		const { app, clock } = await liveCall(true)
		setHidden(true)
		clock.advance(HIDDEN_GRACE_MS - 1)
		expect(voiceSurface.get().status.state).toBe("live")
		clock.advance(1)
		await expect.poll(() => voiceSurface.get().notice).toBe(BACKGROUND_END_NOTE)
		clock.advance(5000)
		await expect.poll(() => app.voice.usage.find((u) => u.final)?.endReason).toBe("background")
		expect(voiceController()?.getSnapshot().connection.state).toBe("idle")
	})

	test("coming back within 2 s keeps the call", async () => {
		const { clock } = await liveCall(true)
		setHidden(true)
		clock.advance(1500)
		setHidden(false)
		clock.advance(5000)
		expect(voiceSurface.get().status.state).toBe("live")
	})

	test("a desktop keeps the call across tab switches", async () => {
		const { clock } = await liveCall(false)
		setHidden(true)
		clock.advance(10_000)
		expect(voiceSurface.get().status.state).toBe("live")
	})

	test("leaving the page closes the session and sends the final bill by keepalive", async () => {
		const { app } = await liveCall(false)
		window.dispatchEvent(new Event("pagehide"))
		expect(app.voice.current()?.sentOf("session.close")).toHaveLength(1)
		expect(app.voice.unloadReports).toMatchObject([
			{ sessionRowId: "row_1", final: true, confirmed: false, endReason: "background" },
		])
	})
})
