// The call's face in Cook: it says what the microphone does, opens Mute and End, and tucks them
// away again by itself, but never from under a hand on the keyboard.
import "@/design-system/styles/app.css"
import { beforeEach, describe, expect, test, vi } from "vitest"
import { page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { createVoiceApp, enableVoice } from "../../../../fixtures/household/voice"
import { VoiceDock, VoiceDockView } from "./VoiceDock"
import { VoiceHost } from "./VoiceHost"

const face = () => page.getByRole("button", { name: "Voice controls" })
const mute = () => page.getByRole("button", { name: "Mute microphone" })

beforeEach(() => {
	localStorage.clear()
	vi.useRealTimers()
})

describe("the call's face in Cook", () => {
	test("Mute and End work the real call", async () => {
		enableVoice({ consented: true })
		const app = createVoiceApp()
		await render(
			<app.Providers>
				<VoiceHost chatOnScreen={false} plusOpen={false} adapters={app.voice} />
				<VoiceDock />
			</app.Providers>,
		)
		await app.runner.run("talk_to_buna", {}, { source: "pointer" })
		await expect.element(face()).toHaveAttribute("aria-description", "Voice is live")
		await userEvent.click(face())
		await userEvent.click(mute())
		await expect.element(face()).toHaveAttribute("aria-description", "Microphone off")
		await expect.element(page.getByRole("button", { name: "Unmute microphone" })).toBeVisible()
		await userEvent.click(page.getByRole("button", { name: "End voice session" }))
		await expect.element(face()).not.toBeInTheDocument()
	})

	test("the controls tuck away by themselves, unless the keyboard is on them", async () => {
		const view = { reading: "listening", live: true, muted: false } as const
		await render(<VoiceDockView {...view} onToggleMute={() => {}} onEnd={() => {}} />)
		await userEvent.hover(document.body) // a mouse resting on it would keep it open
		;(face().element() as HTMLElement).click()
		await expect.element(face()).toHaveAttribute("aria-expanded", "true")
		await expect.element(face(), { timeout: 6000 }).toHaveAttribute("aria-expanded", "false")
		await userEvent.keyboard("{Tab}{Enter}{Tab}")
		await expect.element(mute()).toHaveFocus()
		await new Promise((resolve) => setTimeout(resolve, 4500))
		await expect.element(face()).toHaveAttribute("aria-expanded", "true")
	})
})
