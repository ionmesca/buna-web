// Kept screens: a tab already visited comes back as it was left (its state, its search), while a
// screen kept for one account is never shown to the next one who signs in on the same device.
import "@/design-system/styles/app.css"
import { useState } from "react"
import { expect, test } from "vitest"
import { page } from "vitest/browser"
import { render } from "vitest-browser-react"
import { type AuthPort, BackendProvider, type BackendRuntime, realClock } from "@/backend"
import { createFakeBackend, createScriptedChat } from "@/backend/fake"
import { createFakeAuth } from "@/backend/fake/fakeAuth"
import { observeConnection } from "@/backend/query"
import { KeptScreen, KeptScreens, KeptSlot } from "./kept"

function Tally({ search }: { search: { room: string; sort?: string } }) {
	const [count, setCount] = useState(0)
	return (
		<section>
			<p>
				{search.room} {search.sort ?? "newest"}: {count}
			</p>
			<button type="button" onClick={() => setCount((n) => n + 1)}>
				Add one to {search.room}
			</button>
		</section>
	)
}

type Place = { room: "plan" | "library"; sort?: string } | "cook" | null

/**
 * Stands in for the router and the shell: draws one route's component at a time, as the outlet
 * would, inside a frame for the rooms and bare for Cook (a cover), as AppShell does.
 */
function Rooms() {
	const [place, setPlace] = useState<Place>({ room: "plan" })
	return (
		<>
			<nav>
				<button type="button" onClick={() => setPlace({ room: "plan" })}>
					Go to plan
				</button>
				<button type="button" onClick={() => setPlace({ room: "library" })}>
					Go to library
				</button>
				<button type="button" onClick={() => setPlace({ room: "library", sort: "a to z" })}>
					Sort library
				</button>
				<button type="button" onClick={() => setPlace("cook")}>
					Go to cook
				</button>
				<button type="button" onClick={() => setPlace(null)}>
					Go to sign in
				</button>
			</nav>
			<KeptScreens>
				{place === "cook" ? (
					<p>Cooking</p>
				) : (
					<main>
						{place && <KeptScreen id={place.room} Screen={Tally} search={place} />}
						<KeptSlot />
					</main>
				)}
			</KeptScreens>
		</>
	)
}

function mount() {
	const fake = createFakeBackend()
	const auth: AuthPort = createFakeAuth({
		users: [
			{ email: "ana@example.com", password: "a", name: "Ana" },
			{ email: "chris@example.com", password: "c", name: "Chris" },
		],
		signedInAs: "ana@example.com",
	})
	const runtime: BackendRuntime = {
		mode: "fake",
		client: fake.client,
		auth,
		chat: createScriptedChat(() => {
			throw new Error("no chat here")
		}),
		clock: realClock,
		connection: observeConnection(fake.client, { clock: realClock }),
		appOrigins: [],
	}
	render(
		<BackendProvider runtime={runtime}>
			<Rooms />
		</BackendProvider>,
	)
	return auth
}

const go = (name: string) => page.getByRole("button", { name }).click()

test("a room visited before comes back as it was left, and its new search reaches it", async () => {
	mount()
	await page.getByRole("button", { name: "Add one to plan" }).click()
	await go("Go to library")
	await page.getByRole("button", { name: "Add one to library" }).click()
	await page.getByRole("button", { name: "Add one to library" }).click()
	await expect.element(page.getByText("plan newest: 1")).not.toBeVisible()
	await go("Go to plan")
	await expect.element(page.getByText("plan newest: 1")).toBeVisible()
	await expect.element(page.getByText("library newest: 2")).not.toBeVisible()
	await go("Sort library")
	await expect.element(page.getByText("library a to z: 2")).toBeVisible()
})

test("a trip through a cover (Cook), outside the frame, keeps the rooms as they were", async () => {
	mount()
	await page.getByRole("button", { name: "Add one to plan" }).click()
	await go("Go to cook")
	await expect.element(page.getByText("Cooking")).toBeVisible()
	await expect.element(page.getByText("plan newest: 1")).not.toBeInTheDocument()
	await go("Go to plan")
	await expect.element(page.getByText("plan newest: 1")).toBeVisible()
})

test("a room kept for one account is never shown to the next, who starts afresh", async () => {
	const auth = mount()
	await page.getByRole("button", { name: "Add one to plan" }).click()
	await go("Go to library")
	await page.getByRole("button", { name: "Add one to library" }).click()
	await go("Go to sign in")
	await auth.signOut()
	await expect.poll(() => document.body.textContent).not.toContain("plan newest: 1")
	expect(document.body.textContent).not.toContain("library newest: 1")
	await auth.signInEmail({ email: "chris@example.com", password: "c" })
	await go("Go to library")
	await expect.element(page.getByText("library newest: 0")).toBeVisible()
	await go("Go to plan")
	await expect.element(page.getByText("plan newest: 0")).toBeVisible()
	expect(document.body.textContent).not.toContain(": 1")
})
