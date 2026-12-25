// ⌘K before the palette's chunk has loaded: the keys typed meanwhile are the palette's first query,
// not text in the field behind it, and any close (Escape, ⌘K again, a load that failed) puts the
// focus back.
import "@/design-system/styles/app.css"
import { StrictMode } from "react"
import { afterEach, describe, expect, it } from "vitest"
import { userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { ActionsProvider, createRegistry, createRunner } from "@/actions"
import type { ChatTransport, ChatTurnEnd } from "@/backend"
import { createScreenContext } from "@/context"
import { chatActions, PlusAskField } from "@/domains/chat"
import { VoiceHost, voiceActions } from "@/domains/voice"
import { createVoiceApp, enableVoice } from "../../fixtures/household/voice"
import { CommandPalette } from "./CommandPalette"
import { PaletteEarly, takeEarlyQuery, takeEarlyReturn } from "./PaletteEarly"
import { shellUi } from "./ui-store"

afterEach(() => shellUi.reset())

// StrictMode, as the app renders: a ref attached twice must still remember the field before ⌘K.
function Page() {
	return (
		<StrictMode>
			<input aria-label="Item" />
			<PaletteEarly />
		</StrictMode>
	)
}

describe("the palette asked for early", () => {
	it("holds the typing for the palette and leaves the focused field alone", async () => {
		const screen = await render(<Page />)
		const item = screen.getByRole("textbox", { name: "Item" })
		await userEvent.click(item)
		shellUi.open("palette")
		await expect.element(screen.getByRole("textbox", { name: "Search and commands" })).toHaveFocus()
		await userEvent.keyboard("lib")
		expect(takeEarlyQuery()).toBe("lib")
		await expect.element(item).toHaveValue("")
		expect(takeEarlyReturn()).toBe(item.element())
	})

	it("closes on Escape and returns the focus", async () => {
		const screen = await render(<Page />)
		const item = screen.getByRole("textbox", { name: "Item" })
		await userEvent.click(item)
		shellUi.open("palette")
		await expect.element(screen.getByRole("textbox", { name: "Search and commands" })).toHaveFocus()
		await userEvent.keyboard("{Escape}")
		await expect
			.element(screen.getByRole("textbox", { name: "Search and commands" }))
			.not.toBeInTheDocument()
		await expect.element(item).toHaveFocus()
	})

	it("closed by ⌘K again (or anything else) before it loads, returns the focus too", async () => {
		const screen = await render(<Page />)
		const item = screen.getByRole("textbox", { name: "Item" })
		await userEvent.click(item)
		shellUi.open("palette")
		await expect.element(screen.getByRole("textbox", { name: "Search and commands" })).toHaveFocus()
		await userEvent.keyboard("li")
		// The shortcut toggles the palette through the store, not through the field.
		shellUi.close("palette")
		await expect
			.element(screen.getByRole("textbox", { name: "Search and commands" }))
			.not.toBeInTheDocument()
		await expect.element(item).toHaveFocus()
		// A palette opened later starts empty, with nothing left over from this one.
		expect(takeEarlyQuery()).toBe("")
		expect(takeEarlyReturn()).toBe(true)
	})
})

it("an open palette removes Stop response when the reply finishes without another query", async () => {
	const app = createVoiceApp()
	let finish: (end: ChatTurnEnd) => void = () => {}
	const transport: ChatTransport = {
		send(request, { onEvent }) {
			onEvent({ type: "turn", runId: "run_palette", clientTurnId: request.clientTurnId })
			onEvent({ type: "text", id: "reply", delta: "Let me think" })
			return new Promise((resolve) => {
				finish = resolve
			})
		},
	}
	app.runtime.chat = transport
	const runner = createRunner({
		registry: createRegistry([...chatActions, ...voiceActions]),
		client: app.runtime.client,
		screen: createScreenContext(),
	})
	const screen = await render(
		<app.Providers>
			<ActionsProvider runner={runner}>
				<PlusAskField onSubmitted={() => {}} />
				<CommandPalette />
			</ActionsProvider>
		</app.Providers>,
	)
	await expect.element(screen.getByRole("textbox", { name: "Ask Buna" })).toBeVisible()
	await runner.run("ask_buna", { message: "Plan Friday" }, { source: "pointer" })
	shellUi.open("palette")
	const stop = screen.getByRole("option", { name: "Stop response" })
	await expect.element(stop).toBeVisible()
	finish({ status: "finished" })
	await expect.element(stop).not.toBeInTheDocument()
	await expect.element(screen.getByRole("dialog", { name: "Search and commands" })).toBeVisible()
})

it("an open palette offers live call controls when connecting finishes and removes them when the call ends", async () => {
	enableVoice({ consented: true })
	const app = createVoiceApp()
	app.voice.script.autoStart = false
	const screen = await render(
		<app.Providers>
			<VoiceHost {...{ chatOnScreen: true, plusOpen: false, adapters: app.voice }} />
			<CommandPalette />
		</app.Providers>,
	)
	await expect.element(screen.getByRole("status")).toBeInTheDocument()
	// Until voice knows whose page this is, Talk only answers that it is still loading.
	const talk = async () => (await app.runner.run("talk_to_buna", {}, { source: "pointer" })).ok
	await expect.poll(talk).toBe(true)
	await expect.poll(() => app.voice.current()).toBeDefined()
	shellUi.open("palette")
	const end = screen.getByRole("option", { name: "End voice session" })
	const mute = screen.getByRole("option", { name: "Mute microphone" })
	const silence = screen.getByRole("option", { name: "Stop Buna talking" })
	await expect.element(end).toBeVisible()
	await expect.element(mute).not.toBeInTheDocument()
	await expect.element(silence).not.toBeInTheDocument()
	app.voice.current()?.started()
	await expect.element(mute).toBeVisible()
	await expect.element(silence).toBeVisible()
	await app.runner.run("end_voice", {}, { source: "pointer" })
	await expect.element(end).not.toBeInTheDocument()
	await expect.element(mute).not.toBeInTheDocument()
	await expect.element(silence).not.toBeInTheDocument()
	await expect.element(screen.getByRole("dialog", { name: "Search and commands" })).toBeVisible()
})
