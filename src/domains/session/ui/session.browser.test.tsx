// Session screens in real Chromium on the fake backend: sign-in, the owner claim (one account per
// form, two tabs racing, link copy), joining by invite, the no-household recovery and the gate.
// Each screen also runs axe.
import "@/design-system/styles/app.css"
import {
	createMemoryHistory,
	createRootRoute,
	createRoute,
	createRouter,
	Outlet,
	RouterProvider,
	redirect,
	useLocation,
} from "@tanstack/react-router"
import axe from "axe-core"
import type { ReactNode } from "react"
import { describe, expect, test, vi } from "vitest"
import { type Locator, page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { ActionsProvider, createRegistry, createRunner } from "@/actions"
import { api, BackendProvider, type BackendRuntime, realClock } from "@/backend"
import { createFakeBackend, type FakeDb, fakeHandlers } from "@/backend/fake"
import { observeConnection } from "@/backend/query"
import { createScreenContext } from "@/context/screen-context"
import { seedHousehold } from "../../../../fixtures/household"
import {
	CLAIM_TOKEN,
	FIXTURE_PASSWORD,
	fakeAuthOver,
	INVITE_TOKEN,
	seedAccounts,
	seedClaim,
	seedClaimedInstance,
	seedInvite,
	sessionReadFakes,
	setViewer,
} from "../../../../fixtures/household/session"
import { useSessionGate } from "../data"
import { sessionActions } from "../index"
import { ClaimScreen } from "./ClaimScreen"
import { JoinScreen } from "./JoinScreen"
import { GateView, useGo } from "./SessionGate"
import { SignInScreen } from "./SignInScreen"

const now = () => Date.now()

function world(seed?: (db: FakeDb) => void, latencyMs = 0) {
	const fake = createFakeBackend({ handlers: { ...fakeHandlers, ...sessionReadFakes }, latencyMs })
	seed?.(fake.db)
	return fake
}

type Fake = ReturnType<typeof world>

async function show(
	fake: Fake,
	ui: (go: (to: string) => void) => ReactNode,
	container?: HTMLElement,
) {
	const auth = fakeAuthOver(fake.db)
	const runtime: BackendRuntime = {
		mode: "fake",
		client: fake.client,
		auth,
		chat: {} as BackendRuntime["chat"],
		clock: realClock,
		connection: observeConnection(fake.client, { clock: realClock }),
		appOrigins: [],
	}
	const runner = createRunner({
		registry: createRegistry([...sessionActions]),
		client: fake.client,
		screen: createScreenContext(),
	})
	const go = vi.fn<(to: string) => void>()
	const screen = await render(
		<div data-density="comfortable">
			<BackendProvider runtime={runtime}>
				<ActionsProvider runner={runner}>{ui(go)}</ActionsProvider>
			</BackendProvider>
		</div>,
		container ? { container } : undefined,
	)
	return { screen, go, auth }
}

async function expectNoAxeViolations(element: HTMLElement) {
	const results = await axe.run(element, {
		runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
	})
	expect(results.violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([])
}

type Scope = Pick<Locator, "getByLabelText">

const field = (screen: Scope, label: string) => screen.getByLabelText(label, { exact: true })

describe("sign in", () => {
	const seeded = () => world((db) => seedAccounts(db, seedHousehold(db)))

	test("signs in and goes on to where the person was headed", async () => {
		const { screen, go } = await show(seeded(), (go) => (
			<SignInScreen next="/library?x=1" go={go} />
		))
		await expect.element(screen.getByRole("heading", { name: "Buna" })).toBeVisible()
		await field(screen, "Email").fill("ana@example.com")
		await field(screen, "Password").fill(FIXTURE_PASSWORD)
		await screen.getByRole("button", { name: "Sign in", exact: true }).click()
		await vi.waitFor(() => expect(go).toHaveBeenCalledWith("/library?x=1"))
	})

	test("a return path that leaves the app goes home instead", async () => {
		const { screen, go } = await show(seeded(), (go) => (
			<SignInScreen next="//elsewhere.example" go={go} />
		))
		await field(screen, "Email").fill("ana@example.com")
		await field(screen, "Password").fill(FIXTURE_PASSWORD)
		await screen.getByRole("button", { name: "Sign in", exact: true }).click()
		await vi.waitFor(() => expect(go).toHaveBeenCalledWith("/"))
	})

	test("an empty form names each field, and a wrong password says so and clears it", async () => {
		const { screen, go } = await show(seeded(), (go) => <SignInScreen go={go} />)
		await screen.getByRole("button", { name: "Sign in", exact: true }).click()
		await expect.element(screen.getByText("Enter your email address.")).toBeVisible()
		await expect.element(field(screen, "Email")).toHaveAttribute("aria-invalid", "true")
		await expect.element(field(screen, "Email")).toHaveFocus()
		await expect.element(screen.getByText("Enter your password.")).toBeVisible()

		await field(screen, "Email").fill("ana@example.com")
		await field(screen, "Password").fill("not the password")
		await screen.getByRole("button", { name: "Sign in", exact: true }).click()
		await expect
			.element(screen.getByRole("alert"))
			.toHaveTextContent("That email and password don't match.")
		await expect.element(field(screen, "Password")).toHaveValue("")
		expect(go).not.toHaveBeenCalled()
		await expectNoAxeViolations(screen.container)
	})

	test("a self-hosted Buna says who to ask about a forgotten password", async () => {
		const { screen } = await show(seeded(), (go) => <SignInScreen go={go} />)
		await expect
			.element(screen.getByText("Forgot your password? Ask whoever runs this Buna."))
			.toBeVisible()
		await screen.unmount()
		const cloud = world((db) => db.insert("instance", { edition: "cloud" }))
		const other = await show(cloud, (go) => <SignInScreen go={go} />)
		await expect.element(other.screen.getByRole("heading", { name: "Buna" })).toBeVisible()
		expect(other.screen.container.textContent).not.toContain("Forgot your password")
	})

	test("an install nobody has claimed says so", async () => {
		const { screen } = await show(
			world((db) => seedClaim(db, { now: now() })),
			(go) => <SignInScreen go={go} />,
		)
		await expect.element(screen.getByText(/Nobody has claimed this Buna yet/)).toBeVisible()
	})
})

const OWNER = { name: "Ana", email: "ana@example.com", password: "a long password" }

async function fillClaim(screen: Scope, who = OWNER) {
	await field(screen, "Your name").fill(who.name)
	await field(screen, "Email").fill(who.email)
	await field(screen, "Password").fill(who.password)
}

describe("claim", () => {
	test("claims the install, signs the owner in and opens onboarding", async () => {
		const fake = world((db) => seedClaim(db, { now: now() }))
		const { screen, go, auth } = await show(fake, (go) => (
			<ClaimScreen token={CLAIM_TOKEN} go={go} />
		))
		await expect.element(screen.getByRole("heading", { name: "Claim your Buna" })).toBeVisible()
		await fillClaim(screen)
		await expectNoAxeViolations(screen.container)
		await screen.getByRole("button", { name: "Claim this Buna" }).click()
		await vi.waitFor(() => expect(go).toHaveBeenCalledWith("/onboarding/welcome"))
		expect(auth.getSnapshot()).toMatchObject({ status: "signedIn", user: { email: OWNER.email } })
	})

	test("while a claim is sent the button reads Claiming… and a second press makes nothing more", async () => {
		const fake = world((db) => seedClaim(db, { now: now() }), 150)
		const { screen, go } = await show(fake, (go) => <ClaimScreen token={CLAIM_TOKEN} go={go} />)
		await fillClaim(screen)
		const button = screen.getByRole("button", { name: "Claim this Buna" })
		await button.click()
		const pending = screen.getByRole("button", { name: "Claiming…" })
		await expect.element(pending).toBeDisabled()
		await field(screen, "Password").click()
		await userEvent.keyboard("{Enter}")
		await vi.waitFor(() => expect(go).toHaveBeenCalledTimes(1))
		expect(fake.db.all("users")).toHaveLength(1)
	})

	test("two tabs claim at once: one wins, the other is told it was just claimed", async () => {
		const fake = world((db) => seedClaim(db, { now: now() }), 60)
		const left = document.body.appendChild(document.createElement("div"))
		const right = document.body.appendChild(document.createElement("div"))
		const a = await show(fake, (go) => <ClaimScreen token={CLAIM_TOKEN} go={go} />, left)
		const b = await show(fake, (go) => <ClaimScreen token={CLAIM_TOKEN} go={go} />, right)
		const tabA = page.elementLocator(left)
		const tabB = page.elementLocator(right)
		await fillClaim(tabA)
		await fillClaim(tabB, {
			name: "Chris",
			email: "chris@example.com",
			password: "another long one",
		})
		await Promise.all([
			tabA.getByRole("button", { name: "Claim this Buna" }).click(),
			tabB.getByRole("button", { name: "Claim this Buna" }).click(),
		])
		// Whichever lands first wins; the other tab is told the Buna was just claimed.
		await vi.waitFor(() => expect(a.go.mock.calls.length + b.go.mock.calls.length).toBe(1))
		const [winner, loser] = a.go.mock.calls.length ? [a, tabB] : [b, tabA]
		expect(winner.go).toHaveBeenCalledWith("/onboarding/welcome")
		await expect
			.element(loser.getByRole("heading", { name: "This Buna was just claimed" }))
			.toBeVisible()
		await expect.element(loser.getByRole("button", { name: "Sign in" })).toBeVisible()
		expect(fake.db.all("users")).toHaveLength(1)
	})

	test("a page left open while someone else claims says it was just claimed", async () => {
		const fake = world((db) => seedClaim(db, { now: now() }))
		const { screen } = await show(fake, (go) => <ClaimScreen token={CLAIM_TOKEN} go={go} />)
		await expect.element(screen.getByRole("button", { name: "Claim this Buna" })).toBeVisible()
		setViewer(fake.db, "someone-signed-out")
		await fake.client.action(api.selfHost.claimOwner, {
			token: CLAIM_TOKEN,
			attemptId: "other-tab",
			name: "Chris",
			email: "chris@example.com",
			password: "another long one",
		})
		await expect
			.element(screen.getByRole("heading", { name: "This Buna was just claimed" }))
			.toBeVisible()
	})

	test("an expired link and a replaced link each get their own copy", async () => {
		const expired = world((db) => seedClaim(db, { now: now(), expiresAt: now() - 1 }))
		const a = await show(expired, (go) => <ClaimScreen token={CLAIM_TOKEN} go={go} />)
		await fillClaim(a.screen)
		await a.screen.getByRole("button", { name: "Claim this Buna" }).click()
		await expect
			.element(a.screen.getByRole("alert"))
			.toHaveTextContent(
				"This claim link has expired. Claim links last 24 hours, so make a new one.",
			)
		await a.screen.unmount()

		const replaced = world((db) => seedClaim(db, { now: now() }))
		const b = await show(replaced, (go) => <ClaimScreen token="an-older-token" go={go} />)
		await fillClaim(b.screen)
		await b.screen.getByRole("button", { name: "Claim this Buna" }).click()
		await expect
			.element(b.screen.getByRole("alert"))
			.toHaveTextContent(
				"This claim link doesn't work. It may be copied wrong, or a newer link replaced it.",
			)
	})

	test("a short password is caught beside its field before anything is sent", async () => {
		const fake = world((db) => seedClaim(db, { now: now() }))
		const { screen } = await show(fake, (go) => <ClaimScreen token={CLAIM_TOKEN} go={go} />)
		await fillClaim(screen, { ...OWNER, password: "short" })
		await screen.getByRole("button", { name: "Claim this Buna" }).click()
		await expect.element(screen.getByText("Use at least 8 characters.")).toBeVisible()
		await expect.element(field(screen, "Password")).toHaveAttribute("aria-invalid", "true")
		expect(fake.db.all("users")).toHaveLength(0)
		await expectNoAxeViolations(screen.container)
	})

	test("an install already claimed shows that, with Sign in; no token says where links come from", async () => {
		const claimed = world((db) => {
			const household = seedHousehold(db)
			seedClaimedInstance(db, household, { now: now() })
			setViewer(db, household.userIds.chris)
		})
		const a = await show(claimed, (go) => <ClaimScreen token={CLAIM_TOKEN} go={go} />)
		await expect
			.element(a.screen.getByRole("heading", { name: "This Buna is already claimed" }))
			.toBeVisible()
		await a.screen.getByRole("button", { name: "Sign in" }).click()
		expect(a.go).toHaveBeenCalledWith("/sign-in")
		await a.screen.unmount()

		const b = await show(
			world((db) => seedClaim(db, { now: now() })),
			(go) => <ClaimScreen go={go} />,
		)
		await expect.element(b.screen.getByText(/Open the claim link made for this Buna/)).toBeVisible()
	})
})

describe("join by invite", () => {
	const invited = (
		options: { inviteeEmail?: string; expiresAt?: number; status?: "accepted" } = {},
	) =>
		world((db) => {
			const household = seedHousehold(db)
			db.insert("instance", { edition: "self_host" })
			seedInvite(db, household, { now: now(), ...options })
		})

	test("signed out: names the household, makes the account and joins only that household", async () => {
		const fake = invited({ inviteeEmail: "sam@example.com" })
		const { screen, go } = await show(fake, (go) => <JoinScreen token={INVITE_TOKEN} go={go} />)
		await expect.element(screen.getByRole("heading", { name: "Join Ana's Kitchen" })).toBeVisible()
		await expect.element(screen.getByText(/^Ana invited you\./)).toBeVisible()
		await expect.element(field(screen, "Email")).toHaveValue("sam@example.com")
		await field(screen, "Your name").fill("Sam")
		await field(screen, "Password").fill("a long password")
		await expectNoAxeViolations(screen.container)
		await screen.getByRole("button", { name: "Join", exact: true }).click()
		await vi.waitFor(() => expect(go).toHaveBeenCalledWith("/"))
		const households = (await fake.client.query(
			api.householdMembers.listHouseholdsForUser,
			{},
		)) as Array<{ name: string; isDefault: boolean }>
		expect(households.find((row) => row.isDefault)?.name).toBe("Ana's Kitchen")
	})

	test("signed in: Join accepts the invite", async () => {
		const fake = invited()
		const sam = fake.db.insert("users", { name: "Sam", email: "sam@example.com" })
		fake.db.insert("authAccounts", {
			userId: sam,
			email: "sam@example.com",
			password: FIXTURE_PASSWORD,
		})
		const { screen, go, auth } = await show(fake, (go) => (
			<JoinScreen token={INVITE_TOKEN} go={go} />
		))
		await auth.signInEmail({ email: "sam@example.com", password: FIXTURE_PASSWORD })
		await expect.element(screen.getByText(/Signed in as sam@example.com/)).toBeVisible()
		await screen.getByRole("button", { name: "Join Ana's Kitchen" }).click()
		await vi.waitFor(() => expect(go).toHaveBeenCalledWith("/"))
		expect(fake.db.all("householdMembers").filter((row) => row.userId === sam)).toHaveLength(1)
	})

	test("a closed invite or an unknown link says so before anyone types, with a way on", async () => {
		const expired = invited({ expiresAt: now() - 1 })
		const sam = expired.db.insert("users", { name: "Sam", email: "sam@example.com" })
		expired.db.insert("authAccounts", {
			userId: sam,
			email: "sam@example.com",
			password: FIXTURE_PASSWORD,
		})
		const a = await show(expired, (go) => <JoinScreen token={INVITE_TOKEN} go={go} />)
		await expect
			.element(a.screen.getByRole("alert"))
			.toHaveTextContent("This invite has expired. Ask for a new one.")
		await a.auth.signInEmail({ email: "sam@example.com", password: FIXTURE_PASSWORD })
		await a.screen.getByRole("link", { name: "Open Buna" }).click()
		expect(a.go).toHaveBeenCalledWith("/")
		await a.screen.unmount()

		// A used invite sends a signed-out visitor to sign in, never back to the same dead link.
		const b = await show(invited({ status: "accepted" }), (go) => (
			<JoinScreen token={INVITE_TOKEN} go={go} />
		))
		const used = b.screen.getByRole("alert")
		await expect
			.element(used.getByText("This invite has already been used.", { exact: false }))
			.toBeVisible()
		await used.getByRole("link", { name: "Sign in" }).click()
		expect(b.go).toHaveBeenCalledWith("/sign-in")
		await b.screen.unmount()

		const c = await show(invited(), (go) => <JoinScreen token="not-an-invite" go={go} />)
		await expect
			.element(c.screen.getByRole("heading", { name: "This invite link doesn't work" }))
			.toBeVisible()
	})

	test("where password invites are off, signing in comes first and returns to the invite", async () => {
		const fake = world((db) => {
			db.insert("instance", { edition: "cloud" })
			seedInvite(db, seedHousehold(db), { now: now() })
		})
		const { screen, go } = await show(fake, (go) => <JoinScreen token={INVITE_TOKEN} go={go} />)
		await screen.getByRole("button", { name: "Sign in to join" }).click()
		expect(go).toHaveBeenCalledWith(
			`/sign-in?next=${encodeURIComponent(`/join?token=${INVITE_TOKEN}`)}`,
		)
	})
})

function Probe({ path }: { path: string }) {
	const gate = useSessionGate(path, path)
	return <output>{gate.kind}</output>
}

describe("the gate", () => {
	test("signed out, needs onboarding, done, or no household, kept through a failed read", async () => {
		let sam = ""
		const fake = world((db) => {
			seedAccounts(db, seedHousehold(db))
			sam = db.insert("users", { name: "Sam", email: "sam@example.com" })
			db.insert("authAccounts", {
				userId: sam,
				email: "sam@example.com",
				password: FIXTURE_PASSWORD,
			})
		})
		const { screen, auth } = await show(fake, () => <Probe path="/plan" />)
		await expect.element(screen.getByRole("status")).toHaveTextContent("signIn")
		await auth.signInEmail({ email: "ana@example.com", password: FIXTURE_PASSWORD })
		await expect.element(screen.getByRole("status")).toHaveTextContent("onboarding")
		fake.db.insert("agentOnboardingProfiles", { skipped: true })
		await fake.client.mutation(api.users.ensureMyHousehold, {}) // a no-op write: queries re-run
		await expect.element(screen.getByRole("status")).toHaveTextContent("enter")
		await auth.signOut()
		await auth.signInEmail({ email: "sam@example.com", password: FIXTURE_PASSWORD })
		await expect.element(screen.getByRole("status")).toHaveTextContent("noHousehold")

		// A failed membership read keeps the confirmed no-household answer (native does the same).
		fake.failQuery("householdMembers:listHouseholdsForUser", new Error("Server Error"))
		fake.failNext("users:ensureMyHousehold", new Error("Server Error")) // writes nothing, re-runs reads
		await fake.client.mutation(api.users.ensureMyHousehold, {}).catch(() => undefined)
		await fake.settle()
		await new Promise((resolve) => setTimeout(resolve, 50))
		expect(screen.container.textContent).toBe("noHousehold")
	})

	test("redirects replace the page; no household offers a fresh one or account deletion", async () => {
		const fake = world((db) => {
			const sam = db.insert("users", { name: "Sam", email: "sam@example.com" })
			setViewer(db, sam)
		})
		const { screen, go } = await show(fake, (go) => (
			<>
				<GateView gate={{ kind: "signIn", next: "/plan" }} go={go}>
					never
				</GateView>
				<GateView gate={{ kind: "onboarding", to: "/onboarding/welcome" }} go={go}>
					never
				</GateView>
				<GateView gate={{ kind: "enter" }} go={go}>
					<p>The app</p>
				</GateView>
			</>
		))
		await expect.element(screen.getByText("The app")).toBeVisible()
		expect(go).toHaveBeenCalledWith("/sign-in?next=%2Fplan")
		expect(go).toHaveBeenCalledWith("/onboarding/welcome")
		expect(screen.container.textContent).not.toContain("never")
		await screen.unmount()

		const none = await show(fake, (go) => (
			<GateView gate={{ kind: "noHousehold" }} go={go}>
				never
			</GateView>
		))
		await expect
			.element(none.screen.getByRole("heading", { name: "This account has no household" }))
			.toBeVisible()
		await expectNoAxeViolations(none.screen.container)
		await none.screen.getByRole("button", { name: "Delete this account" }).click()
		expect(none.go).toHaveBeenCalledWith("/settings/account")
		await none.screen.getByRole("button", { name: "Start a fresh household" }).click()
		await vi.waitFor(async () =>
			expect(await fake.client.query(api.householdMembers.listHouseholdsForUser, {})).toHaveLength(
				1,
			),
		)
	})
})

describe("navigation", () => {
	// On the real lane, signing in from /sign-in once looped "/" ⇄ "/plan" forever: the sign-in page,
	// still mounted while /plan loaded, asked to leave again, and each ask restarted the navigation.
	// The route-bound `go` drops a call once the router has left the page that made it.
	function Frame() {
		const { pathname } = useLocation()
		return pathname.startsWith("/sign-in") ? (
			<Outlet />
		) : (
			<section>
				<Outlet />
			</section>
		)
	}

	test("signing in leaves /sign-in once, however often the page asks while /plan loads", async () => {
		let leave: (to: string) => void = () => {}
		const root = createRootRoute({ component: Frame })
		const routes = [
			createRoute({
				getParentRoute: () => root,
				path: "/",
				beforeLoad: () => {
					throw redirect({ to: "/plan" })
				},
			}),
			createRoute({
				getParentRoute: () => root,
				path: "/plan",
				// A route that takes a moment (a lazy chunk, a loader) keeps the navigation pending.
				loader: () => new Promise((resolve) => setTimeout(resolve, 300)),
				component: () => <p>The plan</p>,
			}),
			createRoute({
				getParentRoute: () => root,
				path: "/sign-in",
				component: function SignInRoute() {
					const go = useGo("/sign-in")
					leave = go
					return <SignInScreen go={go} />
				},
			}),
		]
		const router = createRouter({
			routeTree: root.addChildren(routes),
			history: createMemoryHistory({ initialEntries: ["/sign-in"] }),
		})
		let navigations = 0
		router.history.subscribe(() => {
			navigations++
		})
		const { screen } = await show(
			world((db) => seedAccounts(db, seedHousehold(db))),
			() => <RouterProvider router={router} />,
		)
		await field(screen, "Email").fill("ana@example.com")
		await field(screen, "Password").fill(FIXTURE_PASSWORD)
		await screen.getByRole("button", { name: "Sign in", exact: true }).click()
		for (let ask = 0; ask < 5; ask++) {
			leave("/")
			await new Promise((resolve) => setTimeout(resolve, 20))
		}
		await expect.element(screen.getByText("The plan")).toBeVisible()
		expect(router.state.location.pathname).toBe("/plan")
		expect(navigations).toBeLessThanOrEqual(2)
	})
})
