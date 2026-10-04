import "@/design-system/styles/app.css"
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

function permission(state: PermissionState) {
	const status = Object.assign(new EventTarget(), { state })
	vi.spyOn(navigator.permissions, "query").mockImplementation(async (descriptor) => {
		expect(descriptor.name).toBe("microphone")
		return status as PermissionStatus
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
	await expect.element(screen.getByRole("button", { name: /Try again/ })).not.toBeInTheDocument()
	expect(app.voice.starts).toEqual([])
})
