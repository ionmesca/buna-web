import "@/design-system/styles/app.css"
import { act } from "react"
import { afterEach, beforeEach, expect, test, vi } from "vitest"
import { cdp, page } from "vitest/browser"
import { render } from "vitest-browser-react"
import { createVoiceApp, enableVoice } from "../../../../fixtures/household/voice"
import { voiceSurface } from "../actions/status"
import { voiceController } from "../room"
import { VoiceHost } from "./VoiceHost"

const denied = "Buna can't hear you. Allow the microphone for this site in your browser."

beforeEach(() => enableVoice({ consented: true }))
afterEach(() => {
	voiceController()?.stop()
	voiceSurface.reset()
	vi.restoreAllMocks()
})

// The browser seam records live listeners and stale reads, including reads after unmount where
// React would silently ignore a state update. No voice or React code is mocked.
class MicrophonePermission extends EventTarget {
	listeners = new Set<EventListenerOrEventListenerObject>()
	cleanedUp = false
	readAfterCleanup = false
	private value: PermissionState
	constructor(value: PermissionState) {
		super()
		this.value = value
	}
	get state(): PermissionState {
		if (this.cleanedUp) this.readAfterCleanup = true
		return this.value
	}
	set state(value: PermissionState) {
		this.value = value
	}
	override addEventListener(type: string, listener: EventListenerOrEventListenerObject | null) {
		if (type === "change" && listener) this.listeners.add(listener)
		super.addEventListener(type, listener)
	}
	override removeEventListener(type: string, listener: EventListenerOrEventListenerObject | null) {
		if (type === "change" && listener) this.listeners.delete(listener)
		super.removeEventListener(type, listener)
	}
}

function permission(state: PermissionState) {
	const status = new MicrophonePermission(state)
	vi.spyOn(navigator.permissions, "query").mockImplementation(async (descriptor) => {
		expect(descriptor.name).toBe("microphone")
		return status as unknown as PermissionStatus
	})
	return status
}

async function blocked() {
	const app = createVoiceApp()
	app.voice.script.micProblem = "micBlocked"
	const screen = await render(
		<app.Providers>
			<VoiceHost chatOnScreen={false} plusOpen={false} adapters={app.voice} />
		</app.Providers>,
	)
	await expect.poll(() => voiceController()).not.toBeNull()
	await expect
		.poll(() => app.runner.run("talk_to_buna", {}, { source: "pointer" }))
		.toMatchObject({
			ok: true,
		})
	await expect.poll(() => voiceSurface.get().status.state).toBe("error")
	return { screen, app }
}

for (const scheme of ["light", "dark"] as const) {
	for (const width of [390, 1440]) {
		test(`denied at ${width} ${scheme}: browser instructions in full, no Try again`, async () => {
			permission("denied")
			await page.viewport(width, 900)
			await cdp().send("Emulation.setEmulatedMedia", {
				features: [{ name: "prefers-color-scheme", value: scheme }],
			})
			try {
				const { screen } = await blocked()
				const message = screen.getByText(denied, { exact: true }).last()
				await expect.element(message).toBeVisible()
				await expect.element(screen.getByRole("status")).toHaveTextContent(denied)
				await expect
					.element(screen.getByRole("button", { name: /Try again/ }))
					.not.toBeInTheDocument()
				expect(message.element().clientHeight).toBeGreaterThanOrEqual(
					message.element().scrollHeight,
				)
				await expect
					.poll(
						() =>
							getComputedStyle(message.element().parentElement?.parentElement as Element).opacity,
					)
					.toBe("1")
				if (import.meta.env.VITE_VOICE_SHOTS)
					await page.screenshot({
						path: `../../../../shots/voice/f47/denied-${width}-${scheme}.png`,
					})
				await screen.getByRole("button", { name: "Dismiss" }).click()
				await expect.poll(() => voiceSurface.get().status.state).toBe("idle")
			} finally {
				await cdp().send("Emulation.setEmulatedMedia", { features: [] })
				await page.viewport(1440, 900)
			}
		})
	}
}

test("prompt offers Try again, which starts once the microphone can be used", async () => {
	permission("prompt")
	const { screen, app } = await blocked()
	await expect
		.element(screen.getByRole("button", { name: /Allow microphone.*Try again/ }))
		.toBeVisible()
	app.voice.script.micProblem = undefined
	await screen.getByRole("button", { name: /Try again/ }).click()
	await expect.poll(() => voiceSurface.get().status.state).toBe("live")
})

test("an unsupported microphone permission query keeps Try again", async () => {
	vi.spyOn(navigator.permissions, "query").mockRejectedValue(
		new TypeError("Unsupported permission"),
	)
	const { screen } = await blocked()
	await expect.element(screen.getByRole("button", { name: /Try again/ })).toBeVisible()
})

test("without the Permissions API, the capsule keeps Try again", async () => {
	vi.spyOn(navigator, "permissions", "get").mockReturnValue(undefined as unknown as Permissions)
	const { screen } = await blocked()
	await expect.element(screen.getByRole("button", { name: /Try again/ })).toBeVisible()
})

test("permission change events update the showing capsule without starting voice", async () => {
	const status = permission("denied")
	const { screen, app } = await blocked()
	await expect.element(screen.getByRole("status")).toHaveTextContent(denied)
	status.state = "prompt"
	status.dispatchEvent(new Event("change"))
	await expect.element(screen.getByRole("button", { name: /Try again/ })).toBeVisible()
	status.state = "denied"
	status.dispatchEvent(new Event("change"))
	await expect.element(screen.getByRole("status")).toHaveTextContent(denied)
	await expect.element(screen.getByRole("button", { name: /Try again/ })).not.toBeInTheDocument()
	status.state = "granted"
	status.dispatchEvent(new Event("change"))
	await expect.element(screen.getByRole("status")).toHaveTextContent("Allow microphone")
	await expect.element(screen.getByRole("button", { name: /Try again/ })).toBeVisible()
	expect(app.voice.starts).toEqual([])
	app.voice.script.micProblem = undefined
	await screen.getByRole("button", { name: /Try again/ }).click()
	await expect.poll(() => voiceSurface.get().status.state).toBe("live")
})

test("denied then granted offers Try again and explicitly restarts voice", async () => {
	const status = permission("denied")
	const { screen, app } = await blocked()
	await expect.element(screen.getByRole("status")).toHaveTextContent(denied)
	await expect.element(screen.getByRole("button", { name: /Try again/ })).not.toBeInTheDocument()
	status.state = "granted"
	status.dispatchEvent(new Event("change"))
	await expect.element(screen.getByRole("button", { name: /Try again/ })).toBeVisible()
	expect(app.voice.starts).toEqual([])
	app.voice.script.micProblem = undefined
	await screen.getByRole("button", { name: /Try again/ }).click()
	await expect.poll(() => voiceSurface.get().status.state).toBe("live")
})

async function assertCleanedUp(status: MicrophonePermission) {
	expect(status.listeners.size).toBe(0)
	status.cleanedUp = true
	const before = document.body.textContent
	await act(async () => {
		status.state = "prompt"
		status.dispatchEvent(new Event("change"))
	})
	expect(status.listeners.size).toBe(0)
	expect(status.readAfterCleanup).toBe(false)
	expect(document.body.textContent).toBe(before)
}

test.each(["dismiss", "unmount", "start another call"] as const)(
	"%s removes the permission listener and ignores later changes",
	async (cleanup) => {
		const status = permission("denied")
		const { screen, app } = await blocked()
		await expect.element(screen.getByRole("status")).toHaveTextContent(denied)
		expect(status.listeners.size).toBe(1)
		if (cleanup === "unmount") await screen.unmount()
		else if (cleanup === "dismiss") {
			await screen.getByRole("button", { name: "Dismiss" }).click()
			await expect.poll(() => voiceSurface.get().status.state).toBe("idle")
		} else {
			app.voice.script.micProblem = undefined
			await app.runner.run("talk_to_buna", {}, { source: "pointer" })
			await expect.poll(() => voiceSurface.get().status.state).toBe("live")
		}
		await assertCleanedUp(status)
	},
)

test("a permissions query resolving after cleanup never subscribes or updates state", async () => {
	const status = new MicrophonePermission("denied")
	let resolveQuery: (status: PermissionStatus) => void = () => {
		throw new Error("The query has not started")
	}
	let queryStarted: () => void = () => {}
	const started = new Promise<void>((resolve) => {
		queryStarted = resolve
	})
	vi.spyOn(navigator.permissions, "query").mockImplementation(
		() =>
			new Promise<PermissionStatus>((resolve) => {
				resolveQuery = resolve
				queryStarted()
			}),
	)
	const { screen } = await blocked()
	await started
	await screen.unmount()
	status.cleanedUp = true
	const before = document.body.textContent
	await act(async () => {
		resolveQuery(status as unknown as PermissionStatus)
	})
	await assertCleanedUp(status)
	expect(document.body.textContent).toBe(before)
})
