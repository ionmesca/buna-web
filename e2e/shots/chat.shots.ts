// Chat and Ask (S8): the room with its receipts and a suggestion card, a turn undone, History, a
// past sitting, the empty room after New chat, and Ask over Plan (the docked panel on desktop, the
// sheet on a phone). Streaming, the gates and the nudges are component shots in
// src/domains/chat/ui/chat.browser.test.tsx (VITE_S8_SHOTS), since a fake model answers at once.
import { expect, type Page } from "@playwright/test"
import type { Shot } from "../shots.spec.ts"

const thread = (page: Page) => page.getByRole("list", { name: "Conversation" })
const undoButtons = (page: Page) => thread(page).getByRole("button", { name: /^Undo (this|all)$/ })

/** The composer and the loaded thread (or the empty room), so counts are taken after the load. */
async function settled(page: Page) {
	await expect(page.getByRole("textbox", { name: "Ask Buna" })).toBeVisible()
	const empty = page.getByText("Plan meals, build the list, ask what's for dinner.")
	// While the page loads the thread is an empty list; wait for a row.
	await expect(thread(page).getByRole("listitem").first().or(empty)).toBeVisible()
}

export const shots: Shot[] = [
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
		name: "chat-history",
		path: "/chat",
		setup: async (page) => {
			await settled(page)
			await page.getByRole("button", { name: "History" }).click()
			await expect(page.getByRole("dialog", { name: "History" })).toBeVisible()
		},
	},
	{
		name: "chat-past",
		path: "/chat",
		setup: async (page) => {
			await settled(page)
			await page.getByRole("button", { name: "History" }).click()
			const history = page.getByRole("dialog", { name: "History" })
			await history.getByRole("listitem").first().getByRole("button").click()
			await expect(page.getByRole("button", { name: "Back to today" })).toBeVisible()
		},
	},
	{
		name: "ask-over-plan",
		path: "/plan?ask=1",
		setup: settled,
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
