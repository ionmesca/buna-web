// Chat on a restored session whose household lookup has not answered (here it fails): the page
// knows who is signed in, not where. In its own file, so the page starts out not knowing (Chat's scope is the
// page's, like the session).
import "@/design-system/styles/app.css"
import type { ReactNode } from "react"
import { expect, test } from "vitest"
import { page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { api, type ChatTransport, type ChatTurnEnd, useSession } from "@/backend"
import { HOUSEHOLD } from "../../../../fixtures/household"
import { chatWorld } from "../../../../fixtures/household/chat-world"
import { ChatScope } from "../index"
import { openReceipt, useReceiptStrip } from "../receipt-strip"
import { ChatSurface } from "./ChatSurface"

const HOUSEHOLD_READ = "households:getHousehold"

/** The session gate's part: drawn only while someone is signed in, so a sign-out unmounts Chat. */
function SignedIn({ children }: { children: ReactNode }) {
	return useSession().status === "signedIn" ? children : null
}

/** Plan's first row, for the receipt Ana opened. */
function PlanStrip() {
	const strip = useReceiptStrip("plan")
	return strip ? <p>{strip.summary}</p> : null
}

/** A reply that starts and never finishes, until something lets it go. */
function endless(onAbort: () => void): ChatTransport {
	return {
		async send(request, { onEvent, signal }) {
			onEvent({ type: "start" })
			onEvent({
				type: "turn",
				runId: `run_${request.clientTurnId}`,
				clientTurnId: request.clientTurnId,
			})
			onEvent({ type: "text", id: "t0", delta: "Friday could be lentil curry, or" })
			return new Promise<ChatTurnEnd>((resolve) =>
				signal?.addEventListener("abort", () => {
					onAbort()
					resolve({ status: "aborted", sent: true })
				}),
			)
		},
	}
}

test("Ana's household never answered: she signs out, Chris signs in, and nothing of hers is left", async () => {
	localStorage.clear()
	let aborted = false
	const world = chatWorld({
		transport: endless(() => {
			aborted = true
		}),
	})
	const { householdId, userIds } = world.household
	// A restored session whose household lookup fails; the rest of the backend answers.
	world.fake.failQuery(HOUSEHOLD_READ, new Error("Network went away"))
	await render(
		world.wrap(
			<div className="flex h-[760px] w-[390px] flex-col bg-background text-label-primary">
				<SignedIn>
					<ChatScope />
					<ChatSurface frame="panel" />
					<PlanStrip />
				</SignedIn>
			</div>,
		),
	)
	const field = page.getByRole("textbox", { name: "Ask Buna" })
	await userEvent.fill(field, "Something only Ana asks")
	await userEvent.keyboard("{Enter}")
	await expect.element(page.getByText(/Friday could be lentil curry, or/)).toBeVisible()
	await userEvent.fill(field, "Half a thought of Ana's")
	openReceipt({
		id: "run_ana",
		summary: "Fri dinner · Lentil curry",
		runId: "run_ana",
		room: "plan",
	})
	await expect.element(page.getByText("Fri dinner · Lentil curry")).toBeVisible()

	await world.runtime.auth.signOut()
	const chris = HOUSEHOLD.members[1]
	await world.runtime.auth.signInEmail({ email: chris.email, password: "test-only" })
	// Chris's household answers (any write makes the fake answer again).
	world.fake.failQuery(HOUSEHOLD_READ, undefined)
	world.fake.db.insert("fakeSession", { userId: userIds.chris })
	await world.fake.client.mutation(api.householdMembers.setDefaultHousehold, { householdId })
	await world.settle()

	await expect.element(field).toBeVisible()
	await expect.element(field).toHaveValue("")
	await expect.element(page.getByText(/Something only Ana asks/)).not.toBeInTheDocument()
	await expect.element(page.getByText(/Friday could be lentil curry, or/)).not.toBeInTheDocument()
	await expect.element(page.getByText("Fri dinner · Lentil curry")).not.toBeInTheDocument()
	const kept = Object.keys(localStorage).filter((key) =>
		localStorage.getItem(key)?.includes("Half a thought"),
	)
	expect(kept, "Ana's draft is not left on the device").toEqual([])
	expect(aborted, "Ana's reply is let go").toBe(true)
})
