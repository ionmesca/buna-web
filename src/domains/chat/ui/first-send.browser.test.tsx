// A message sent in the first moment after a page load, while Chat is still learning which
// household the person is in. In its own file, so the page starts out not knowing.
import "@/design-system/styles/app.css"
import { expect, test } from "vitest"
import { page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { api } from "@/backend"
import { chatWorld } from "../../../../fixtures/household/chat-world"
import { ChatScope } from "../index"
import { currentChatScope } from "../status"
import { ChatSurface } from "./ChatSurface"

const HOUSEHOLD_READ = "households:getHousehold"

test("a message sent before Chat knows the household leaves once it does, and its reply shows", async () => {
	localStorage.clear()
	let leave = () => {}
	const world = chatWorld({
		replies: [{ reply: "Lemons are on the list." }],
		holdTransport: new Promise<void>((resolve) => {
			leave = resolve
		}),
	})
	// A fresh load: the household read has not answered yet.
	world.fake.failQuery(HOUSEHOLD_READ, new Error("Not answered yet"))
	await render(
		world.wrap(
			<div className="flex h-[760px] w-[390px] flex-col bg-background text-label-primary">
				<ChatScope />
				<ChatSurface frame="panel" />
			</div>,
		),
	)
	const field = page.getByRole("textbox", { name: "Ask Buna" })
	await userEvent.fill(field, "Add lemons")
	await userEvent.keyboard("{Enter}")
	await expect.element(page.getByText(/Add lemons/)).toBeVisible()
	expect(currentChatScope(), "Chat does not know the household yet").toBeUndefined()

	// The household answers (any write makes the fake answer again), then the request leaves.
	world.fake.failQuery(HOUSEHOLD_READ, undefined)
	const { householdId } = world.household
	await world.fake.client.mutation(api.householdMembers.setDefaultHousehold, { householdId })
	await expect.poll(() => currentChatScope()?.household).toBe(householdId)
	leave()

	await expect.element(page.getByText(/Lemons are on the list/)).toBeVisible()
	await expect.element(page.getByText("Not sent")).not.toBeInTheDocument()
	await expect.element(field).toHaveValue("")
})
