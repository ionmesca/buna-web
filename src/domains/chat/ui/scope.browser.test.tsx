// Chat's scope on a first page load, in its own file so the page has not yet learned who is here
// (the scope is unknown until the session and the household answer).
import "@/design-system/styles/app.css"
import { expect, test } from "vitest"
import { page } from "vitest/browser"
import { render } from "vitest-browser-react"
import { api } from "@/backend"
import { useHousehold } from "@/domains/household"
import { chatWorld } from "../../../../fixtures/household/chat-world"
import { ChatScope } from "../index"

/** What the household read says right now. */
function HouseholdProbe() {
	const household = useHousehold()
	if (household.status !== "ready") return <p>loading</p>
	return <p>{household.data ? "household" : "no household"}</p>
}

test("a first load where the household answers none for a moment keeps the saved draft", async () => {
	localStorage.clear()
	const world = chatWorld({ seed: false })
	const session = world.runtime.auth.getSnapshot()
	if (session.status !== "signedIn") throw new Error("Ana is signed in")
	const { householdId, userIds } = world.household
	const key = `buna.chat.draft:${session.user.id}:${householdId}`
	localStorage.setItem(key, "Saved before the reload")
	// The moment between sign-in and the backend knowing who asks: no membership answered yet.
	const membership = world.fake.db.all("householdMembers").find((m) => m.userId === userIds.ana)
	if (!membership) throw new Error("Ana is a member")
	world.fake.db.delete(membership._id)

	await render(
		world.wrap(
			<>
				<ChatScope />
				<HouseholdProbe />
			</>,
		),
	)
	await expect.element(page.getByText("no household")).toBeVisible()
	// The backend learns who asks (any write makes the fake answer again).
	world.fake.db.insert("householdMembers", { householdId, userId: userIds.ana, role: "owner" })
	await world.fake.client.mutation(api.householdMembers.setDefaultHousehold, { householdId })
	await expect.element(page.getByText("household", { exact: true })).toBeVisible()

	expect(localStorage.getItem(key)).toBe("Saved before the reload")
	const { sharedChatDraft } = await import("../draft")
	expect(sharedChatDraft().get()).toBe("Saved before the reload")
})
