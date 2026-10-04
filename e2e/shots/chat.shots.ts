// Chat and Ask (S8): the room with its receipts, a turn undone, Ask over Plan (the docked panel on
// desktop, the sheet on a phone), a voice call's pill on the composer, History, a past sitting and
// the empty room after New chat. On the seeded lane the thread starts with S1's onboarding pair and
// there is no past sitting, so History's shot files today's first. Streaming, the gates and the
// nudges are component shots in src/domains/chat/ui/chat.browser.test.tsx (VITE_S8_SHOTS), since a
// fake model answers at once.
import { expect, type Page, test } from "@playwright/test"
import type { Shot } from "../shots.spec.ts"

const thread = (page: Page) => page.getByRole("list", { name: "Conversation" })
const undoButtons = (page: Page) => thread(page).getByRole("button", { name: /^Undo (this|all)$/ })

/** The composer and the loaded thread (or the empty room), so counts are taken after the load. */
async function settled(page: Page) {
	await expect(page.getByRole("textbox", { name: "Ask Buna" })).toBeVisible()
	// The empty room's own marker: the Ask panel and sheet carry an "Ask Buna" heading too.
	const empty = page.locator("[data-chat-empty]")
	// While the page loads the thread is an empty list; wait for a row.
	await expect(thread(page).getByRole("listitem").or(empty).first()).toBeVisible()
}

type VoiceWindow = Window & {
	__buna?: { actions: { run(name: string, input: unknown): Promise<{ ok: boolean }> } }
}

/** History, holding at least one past sitting: New chat files today's when there is none. */
async function history(page: Page) {
	await settled(page)
	const dialog = page.getByRole("dialog", { name: "History" })
	const open = async () => {
		await page.getByRole("button", { name: "History" }).click()
		const empty = dialog.getByText("No past chats yet")
		await expect(dialog.getByRole("listitem").first().or(empty)).toBeVisible()
		return !(await empty.isVisible())
	}
	if (await open()) return dialog
	await page.keyboard.press("Escape")
	await expect(dialog).toHaveCount(0)
	await page.getByRole("button", { name: "New chat" }).click()
	await expect(thread(page)).toHaveCount(0)
	await open()
	return dialog
}

/** Every shot runs in four frames inside one runner test; each frame buys itself time. */
const timed = (shot: Shot): Shot => ({
	...shot,
	setup: async (page) => {
		test.info().setTimeout(test.info().timeout + 10_000)
		await shot.setup?.(page)
	},
})

const views: Shot[] = [
	{ name: "chat-room", path: "/chat", setup: settled },
	{
		name: "chat-undone",
		path: "/chat",
		setup: async (page) => {
			await settled(page)
			const before = await undoButtons(page).count()
			const field = page.getByRole("textbox", { name: "Ask Buna" })
			await field.fill("Add lemons to the shopping list")
			await field.press("Enter")
			await expect(undoButtons(page)).toHaveCount(before + 1)
			await undoButtons(page).last().click()
			await expect(thread(page).getByRole("button", { name: "Undone" }).last()).toBeDisabled()
		},
	},
	{
		name: "ask-over-plan",
		path: "/plan?ask=1",
		setup: settled,
	},
	{
		name: "plus-ask",
		path: "/plan",
		setup: async (page) => {
			await page.getByRole("button", { name: "Add or ask" }).first().click()
			await expect(page.getByRole("textbox", { name: "Ask Buna" })).toBeVisible()
		},
	},
	{
		name: "chat-voice",
		path: "/chat",
		setup: async (page) => {
			await settled(page)
			await page.evaluate(() =>
				localStorage.setItem("buna.voice.consent.acceptedAt", "1759536000000"),
			)
			await expect
				.poll(() =>
					page.evaluate(() =>
						(window as VoiceWindow).__buna?.actions.run("talk_to_buna", {}).then((a) => a.ok),
					),
				)
				.toBe(true)
			await expect(page.locator("[data-voice-pill=listening]")).toBeVisible()
		},
	},
	{
		name: "chat-history",
		path: "/chat",
		setup: async (page) => {
			await history(page)
		},
	},
	{
		name: "chat-past",
		path: "/chat",
		setup: async (page) => {
			const dialog = await history(page)
			await dialog.getByRole("listitem").first().getByRole("button").click()
			await expect(page.getByRole("button", { name: "Back to today" })).toBeVisible()
		},
	},
	{
		// Last: New chat files the sitting on the seeded lane and the cut outlives a reload.
		name: "chat-new",
		path: "/chat",
		setup: async (page) => {
			await settled(page)
			await page.getByRole("button", { name: "New chat" }).click()
			await expect(thread(page)).toHaveCount(0)
		},
	},
]

export const shots: Shot[] = views.map(timed)
