// Kept screens: a tab already visited comes back as it was left (its state, its search, its live
// reads, current), through a trip to a cover and back; a screen kept for one account is never shown
// to the next one who signs in on the same device.
import "@/design-system/styles/app.css"
import { type ComponentType, useEffect, useState } from "react"
import { expect, test } from "vitest"
import { page } from "vitest/browser"
import { render } from "vitest-browser-react"
import {
	type AuthPort,
	api,
	BackendProvider,
	type BackendRuntime,
	querySpec,
	useBackendQuery,
} from "@/backend"
import {
	createFakeBackend,
	createFakeClock,
	createScriptedChat,
	type FakeHandlers,
} from "@/backend/fake"
import { createFakeAuth } from "@/backend/fake/fakeAuth"
import { observeConnection } from "@/backend/query"
import { AdaptiveMenu } from "@/design-system/components/AdaptiveMenu"
import { RollingCount } from "@/design-system/components/RollingCount"
import { Button } from "@/design-system/primitives/button"
import { KEPT_READS_HOLD_MS, KeptScreen, KeptScreens, KeptSlot } from "./kept"

type Search = { room: string; sort?: string }

function Tally({ search }: { search: Search }) {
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

const household = querySpec(api.households.getHousehold, {}, (raw) => ({
	name: String((raw as { name?: unknown } | null)?.name ?? ""),
}))

/** Every answer the household screen drew, in order: "loading" or the name. */
let drew: string[] = []

function Household(_: { search: Search }) {
	const read = useBackendQuery(household)
	const shown = read.status === "ready" ? read.data.name : read.status
	drew.push(shown)
	return <p>Household: {shown}</p>
}

const handlers: FakeHandlers = {
	"households:getHousehold": ({ db }) => db.all("households")[0] ?? null,
	"households:upsertHousehold": ({ db }, args: { name: string }) => {
		const found = db.all("households")[0]
		if (found) db.patch(found._id, { name: args.name })
		return { success: true }
	},
}

type Place = (Search & { room: "plan" | "library"; keep?: boolean }) | "cook" | null

/**
 * Stands in for the router and the shell: draws one route's component at a time, as the outlet
 * would, inside a frame for the rooms and bare for Cook (a cover), as AppShell does.
 */
function Rooms({
	plan,
	steer,
}: {
	plan: ComponentType<{ search: Search }>
	/** A way to change rooms without a press (as Back does), which would close an open menu. */
	steer?: (go: (place: Place) => void) => void
}) {
	const [place, setPlace] = useState<Place>({ room: "plan" })
	useEffect(() => steer?.(setPlace), [steer])
	const room = place !== "cook" && place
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
				<button type="button" onClick={() => setPlace({ room: "library", keep: false })}>
					Open a library review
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
						{room && (
							<KeptScreen
								id={room.room}
								Screen={room.room === "plan" ? plan : Tally}
								search={{ room: room.room, sort: room.sort }}
								keep={room.keep}
							/>
						)}
						<KeptSlot />
					</main>
				)}
			</KeptScreens>
		</>
	)
}

function mount(
	plan: ComponentType<{ search: Search }> = Tally,
	steer?: (go: (place: Place) => void) => void,
	open: (auth: AuthPort) => AuthPort = (auth) => auth,
) {
	drew = []
	const clock = createFakeClock()
	const fake = createFakeBackend({
		handlers,
		seed: (db) => db.insert("households", { name: "Ana's Kitchen" }),
	})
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
		auth: open(auth),
		chat: createScriptedChat(() => {
			throw new Error("no chat here")
		}),
		clock,
		connection: observeConnection(fake.client, { clock }),
		appOrigins: [],
	}
	render(
		<BackendProvider runtime={runtime}>
			<Rooms plan={plan} steer={steer} />
		</BackendProvider>,
	)
	return { auth, clock, fake }
}

const go = (name: string) => page.getByRole("button", { name }).click()

test("a room visited before comes back as it was left, and its new search reaches it", async () => {
	mount()
	await page.getByRole("button", { name: "Add one to plan" }).click()
	await go("Go to library")
	await page.getByRole("button", { name: "Add one to library" }).click()
	await page.getByRole("button", { name: "Add one to library" }).click()
	await expect.element(page.getByText("plan newest: 1")).not.toBeVisible()
	// Hidden, a room is inert: no focus there, and page-wide styles that ask what is on the page skip it.
	expect(page.getByText("plan newest: 1").element().closest("[inert]")).not.toBeNull()
	await go("Go to plan")
	await expect.element(page.getByText("plan newest: 1")).toBeVisible()
	expect(page.getByText("plan newest: 1").element().closest("[inert]")).toBeNull()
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

test("a room left while it asked not to be kept is drawn fresh next time", async () => {
	mount()
	await go("Open a library review")
	await page.getByRole("button", { name: "Add one to library" }).click()
	await go("Go to plan")
	await go("Go to library")
	await expect.element(page.getByText("library newest: 0")).toBeVisible()
})

test("a hidden room's reads stay live: back within the hold, the latest answer is there at once", async () => {
	const { fake, clock } = mount(Household)
	await expect.element(page.getByText("Household: Ana's Kitchen")).toBeVisible()
	await go("Go to library")
	await fake.client.mutation(api.households.upsertHousehold, { name: "Ana and Chris" })
	await fake.settle()
	clock.advance(KEPT_READS_HOLD_MS - 1000)
	const before = drew.length
	await go("Go to plan")
	await expect.element(page.getByText("Household: Ana and Chris")).toBeVisible()
	expect(drew.slice(before)).not.toContain("loading")
})

test("once the hold has run out, a hidden room's reads let go and a return asks again", async () => {
	const { clock } = mount(Household)
	await expect.element(page.getByText("Household: Ana's Kitchen")).toBeVisible()
	await go("Go to library")
	clock.advance(KEPT_READS_HOLD_MS)
	const before = drew.length
	await go("Go to plan")
	await expect.element(page.getByText("Household: Ana's Kitchen")).toBeVisible()
	expect(drew.slice(before)).toContain("loading")
})

test("a room kept for one account is never shown to the next, who starts afresh", async () => {
	const { auth } = mount()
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

/** `auth` on an open drawn before its session answers: presumed to be `account`'s until `answer`. */
function presumedAs(account: string | undefined, auth: AuthPort) {
	let answered = false
	const listeners = new Set<() => void>()
	const presumed = { status: "loading", presumed: account ?? "" } as const
	const port: AuthPort = {
		...auth,
		getSnapshot: () => (answered ? auth.getSnapshot() : presumed),
		subscribe(listener) {
			listeners.add(listener)
			return () => listeners.delete(listener)
		},
	}
	const answer = () => {
		answered = true
		for (const listener of [...listeners]) listener()
	}
	return { port, answer }
}
const idOf = (auth: AuthPort) => {
	const session = auth.getSnapshot()
	return session.status === "signedIn" ? session.user.id : undefined
}

test("a room drawn before the session answers stays as it is once it does", async () => {
	let answer = () => {}
	mount(Tally, undefined, (auth) => {
		const open = presumedAs(idOf(auth), auth)
		answer = open.answer
		return open.port
	})
	await page.getByRole("button", { name: "Add one to plan" }).click()
	await expect.element(page.getByText("plan newest: 1")).toBeVisible()
	answer()
	await go("Go to library")
	await go("Go to plan")
	await expect.element(page.getByText("plan newest: 1")).toBeVisible()
})

test("a room drawn for the account last here starts afresh when the session is another's", async () => {
	let answer = () => {}
	mount(Tally, undefined, (auth) => {
		const open = presumedAs("users_before", auth)
		answer = open.answer
		return open.port
	})
	await page.getByRole("button", { name: "Add one to plan" }).click()
	await expect.element(page.getByText("plan newest: 1")).toBeVisible()
	answer()
	await expect.element(page.getByText("plan newest: 0")).toBeVisible()
	expect(document.body.textContent).not.toContain(": 1")
})

function Counter(_: { search: Search }) {
	const [count, setCount] = useState(1)
	return (
		<section>
			<button type="button" onClick={() => setCount((n) => n + 1)}>
				Count up
			</button>
			<RollingCount value={count} />
			<AdaptiveMenu
				label="Room actions"
				trigger={<Button>Room actions</Button>}
				sections={[{ rows: [{ label: "Rename the room", onSelect: () => {} }] }]}
			/>
		</section>
	)
}

test("a room comes back as it was left: no count rolls again, and a menu left open is closed", async () => {
	let goTo: (place: Place) => void = () => {}
	mount(Counter, (go) => {
		goTo = go
	})
	await go("Count up")
	await page.getByRole("button", { name: "Room actions" }).click()
	await expect.element(page.getByText("Rename the room")).toBeVisible()
	goTo({ room: "library" }) // Back, with the menu still open
	await expect.element(page.getByText("library newest: 0")).toBeVisible()
	goTo({ room: "plan" })
	await expect.element(page.getByRole("button", { name: "Count up" })).toBeVisible()
	const main = document.querySelector("main")
	const playing = main?.getAnimations({ subtree: true }).filter((a) => a.playState === "running")
	expect(playing).toEqual([])
	await expect.element(page.getByText("Rename the room")).not.toBeInTheDocument()
})
