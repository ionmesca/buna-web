// The two approval pages in real Chromium on the fake backend: an app asking to connect and a tool's
// code, from the first look to the answer, with sign-in on the way. Each also runs axe.
import "@/design-system/styles/app.css"
import axe from "axe-core"
import type { ReactNode } from "react"
import { beforeAll, describe, expect, test, vi } from "vitest"
import { userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { ActionsProvider, createRegistry, createRunner } from "@/actions"
import { BackendProvider, type BackendRuntime, realClock } from "@/backend"
import { createFakeBackend, type FakeHandlers, fakeHandlers } from "@/backend/fake"
import { observeConnection } from "@/backend/query"
import { createScreenContext } from "@/context/screen-context"
import { browserRegion } from "@/lib/region"
import { seedHousehold } from "../../../../fixtures/household"
import { DemoApp } from "../../../../fixtures/household/demo-world"
import {
	DEVICE_CODE,
	FIXTURE_PASSWORD,
	fakeAuthOver,
	seedAccounts,
	seedDeviceCode,
	sessionReadFakes,
} from "../../../../fixtures/household/session"
import { sessionActions } from "../index"
import { ApproveAppScreen } from "./ApproveAppScreen"
import { ApproveDeviceScreen } from "./ApproveDeviceScreen"

const REQUEST = {
	client_id: "Meal Helper",
	redirect_uri: "https://meals.example/callback",
	response_type: "code",
	state: "12345678901234567890",
	code_challenge: "challenge",
	code_challenge_method: "S256",
	resource: "https://heybuna.com/mcp",
	scope: "calendar:read calendar:write",
}

beforeAll(async () => {
	await Promise.all(sessionActions.map((action) => action.load()))
})

const NEWCOMER = "newcomer@example.com"

interface World {
	/** Someone who has just signed up on the way here. */
	newcomer?: boolean
	signedIn?: boolean
	handlers?: FakeHandlers
	secondHousehold?: boolean
}

function world({
	signedIn = true,
	handlers = {},
	secondHousehold = false,
	newcomer = false,
}: World = {}) {
	const fake = createFakeBackend({
		handlers: { ...fakeHandlers, ...sessionReadFakes, ...handlers },
	})
	const household = seedHousehold(fake.db)
	fake.db.insert("instance", { edition: "cloud" })
	seedAccounts(fake.db, household)
	seedDeviceCode(fake.db, Date.now())
	if (newcomer)
		fake.db.insert("authAccounts", {
			userId: fake.db.insert("users", { name: "Newcomer", email: NEWCOMER }),
			email: NEWCOMER,
			password: FIXTURE_PASSWORD,
		})
	if (secondHousehold)
		fake.db.insert("householdMembers", {
			householdId: fake.db.insert("households", { name: "Cabin" }),
			userId: household.userIds.ana,
			role: "member",
			isDefault: false,
		})
	return { fake, household, signedIn, email: newcomer ? NEWCOMER : "ana@example.com" }
}

async function show(
	{ fake, signedIn, email }: ReturnType<typeof world>,
	ui: (go: (to: string) => void) => ReactNode,
) {
	const auth = fakeAuthOver(fake.db)
	if (signedIn) await auth.signInEmail({ email, password: FIXTURE_PASSWORD })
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
	)
	return { screen, go, auth }
}

async function showApp(setup: ReturnType<typeof world>, search: Record<string, unknown> = REQUEST) {
	const leave = vi.fn<(url: string) => void>()
	const shown = await show(setup, (go) => (
		<ApproveAppScreen search={search} go={go} leave={leave} />
	))
	const button = (name: string) => shown.screen.getByRole("button", { name, exact: true })
	const rows = () =>
		Array.from(shown.screen.container.querySelectorAll("li")).map((row) => row.textContent)
	return { ...shown, leave, button, rows }
}

async function expectNoAxeViolations(element: HTMLElement) {
	const results = await axe.run(element, {
		runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
	})
	expect(results.violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([])
}

const approvals = (setup: ReturnType<typeof world>) => setup.fake.db.all("approvals")

describe("an app asks to connect", () => {
	test("Allow grants what it asked for and takes the person back with its state", async () => {
		const setup = world()
		const { screen, leave, button, rows } = await showApp(setup)
		await expect
			.element(screen.getByRole("heading", { name: "Let this app use your Buna?" }))
			.toBeVisible()
		await expect.element(screen.getByText("Ana's Kitchen")).toBeVisible()
		await expect.element(screen.getByText("ana@example.com")).toBeVisible()
		expect(rows()).toEqual(["See and change your plan"])
		await expectNoAxeViolations(screen.container)

		await button("Allow").click()
		await expect.element(screen.getByRole("heading", { name: /^Back to/ })).toBeVisible()
		expect(approvals(setup)).toMatchObject([
			{
				householdId: setup.household.householdId,
				tokenClass: "full",
				selectedScopes: ["calendar:read", "calendar:write"],
				state: REQUEST.state,
				resource: REQUEST.resource,
			},
		])
		const back = new URL(leave.mock.calls[0]?.[0] ?? "")
		expect(back.origin + back.pathname).toBe(REQUEST.redirect_uri)
		expect(back.searchParams.get("state")).toBe(REQUEST.state)
	})

	test("Not now tells the app no, with its state, and grants nothing", async () => {
		const setup = world()
		const { leave, button } = await showApp(setup)
		await button("Not now").click()
		await vi.waitFor(() => expect(leave).toHaveBeenCalledOnce())
		const back = new URL(leave.mock.calls[0]?.[0] ?? "")
		expect(back.searchParams.get("error")).toBe("access_denied")
		expect(back.searchParams.get("state")).toBe(REQUEST.state)
		expect(approvals(setup)).toEqual([])
	})

	test("Only let it look rewrites the list and narrows the grant", async () => {
		const setup = world()
		const { button, rows } = await showApp(setup)
		await button("Only let it look").click()
		await expect.element(button("Let it change things too")).toBeVisible()
		expect(rows()).toEqual(["See your plan"])
		await button("Allow").click()
		await vi.waitFor(() =>
			expect(approvals(setup)).toMatchObject([
				{ tokenClass: "readonly", selectedScopes: ["calendar:read"] },
			]),
		)
	})

	test("an app that named nothing gets Buna's own reads, sent as no choice at all", async () => {
		const setup = world()
		const { button, rows, screen } = await showApp(setup, { ...REQUEST, scope: undefined })
		await expect.element(button("Allow")).toBeEnabled()
		expect(rows()).toEqual(["See your plan", "See your recipes"])
		expect(screen.container.textContent).not.toContain("Only let it look")
		await button("Allow").click()
		await vi.waitFor(() =>
			expect(approvals(setup)).toMatchObject([{ tokenClass: "readonly", selectedScopes: [] }]),
		)
	})

	test("an app that asks only to stay connected has nothing to allow", async () => {
		const { button } = await showApp(world(), { ...REQUEST, scope: "offline_access" })
		await expect.element(button("Allow")).toBeDisabled()
		await expect.element(button("Not now")).toBeEnabled()
	})

	test("the household picked is the one opened", async () => {
		const setup = world({ secondHousehold: true })
		const { screen, button } = await showApp(setup)
		await screen.getByLabelText("Household").selectOptions("Cabin")
		await button("Allow").click()
		await vi.waitFor(() => expect(approvals(setup)).toHaveLength(1))
		expect(setup.fake.db.get(String(approvals(setup)[0]?.householdId))?.name).toBe("Cabin")
	})

	test("signed out, sign-in comes first and leads back to the same request", async () => {
		const { go } = await showApp(world({ signedIn: false }))
		await vi.waitFor(() => expect(go).toHaveBeenCalled())
		const signIn = new URL(go.mock.calls[0]?.[0] ?? "", "https://app.test")
		expect(signIn.pathname).toBe("/sign-in")
		expect(signIn.searchParams.has("switchAccount")).toBe(false)
		const next = new URL(signIn.searchParams.get("next") ?? "", "https://app.test")
		expect(next.pathname).toBe("/authorize")
		expect(Object.fromEntries(next.searchParams)).toEqual(REQUEST)
	})

	test("Switch account signs out and asks which account next", async () => {
		const { go, button, auth } = await showApp(world())
		await button("Switch account").click()
		await vi.waitFor(() => expect(go).toHaveBeenCalled())
		expect(auth.getSnapshot().status).toBe("signedOut")
		const signIn = new URL(go.mock.calls[0]?.[0] ?? "", "https://app.test")
		expect(signIn.searchParams.get("switchAccount")).toBe("1")
		expect(signIn.searchParams.get("next")).toContain("/authorize?client_id=Meal+Helper")
	})

	test("a sign-out that fails is said, and the person stays with this account", async () => {
		const { screen, go, button, auth } = await showApp(world())
		await expect.element(button("Switch account")).toBeVisible()
		auth.signOut = async () => ({ ok: false, code: "unreachable", message: "No connection." })
		await button("Switch account").click()
		await expect.element(screen.getByRole("alert").last()).toHaveTextContent("No connection.")
		await expect.element(button("Allow")).toBeEnabled()
		expect(go).not.toHaveBeenCalled()
	})

	test("a new person gets a household in this browser's region, and can allow at once", async () => {
		const setup = world({ newcomer: true })
		const { screen, button } = await showApp(setup)
		await expect.element(screen.getByText("Newcomer's household")).toBeVisible()
		const made = setup.fake.db.all("households").find((row) => row.isPersonal === true)
		expect(made?.region).toBe(browserRegion())
		await button("Allow").click()
		await vi.waitFor(() =>
			expect(approvals(setup)).toMatchObject([{ householdId: made?._id, tokenClass: "full" }]),
		)
	})

	test("an account that can't be read is said, and Try again goes on", async () => {
		let broken = true
		const real = fakeHandlers["users:ensureHouseholdForAuthorization"]
		const { screen } = await showApp(
			world({
				handlers: {
					"users:ensureHouseholdForAuthorization": (ctx, args) => {
						if (broken) throw new Error("Connection lost while mutation was in flight")
						return real?.(ctx, args)
					},
				},
			}),
		)
		await expect
			.element(screen.getByRole("alert"))
			.toMatchTextContent(/^We couldn't reach Buna\. Check your connection and try again\./)
		broken = false
		await screen.getByRole("button", { name: "Try again" }).click()
		await expect
			.element(screen.getByRole("heading", { name: "Let this app use your Buna?" }))
			.toBeVisible()
	})

	test("the reason an app's own site gives no answer is the backend's to say", async () => {
		const { screen } = await showApp(
			world({
				handlers: {
					"oauthServer:previewAuthorizationRequest": () => ({
						ok: false,
						error: "server_error",
						errorDescription: "Couldn't reach the app. Try again in a minute.",
					}),
				},
			}),
		)
		await expect
			.element(screen.getByRole("alert"))
			.toMatchTextContent(/^Couldn't reach the app\. Try again in a minute\./)
	})

	test("a part given twice is refused, signed in or not, and never dropped", async () => {
		const { screen, go } = await showApp(world({ signedIn: false }), {
			...REQUEST,
			state: ["one", "two"],
		})
		await expect
			.element(screen.getByRole("heading", { name: "Buna couldn't check this app" }))
			.toBeVisible()
		expect(go).not.toHaveBeenCalled()
	})

	test("a request that can't be granted stays here, with no way to answer it", async () => {
		const { screen, leave } = await showApp(world(), {
			...REQUEST,
			redirect_uri: "http://meals.example/callback",
		})
		await expect
			.element(screen.getByRole("heading", { name: "Buna couldn't check this app" }))
			.toBeVisible()
		await expect.element(screen.getByText("Invalid redirect_uri.")).toBeVisible()
		expect(screen.container.querySelector("button")).toBeNull()
		expect(screen.container.textContent).not.toContain("Meal Helper")
		expect(leave).not.toHaveBeenCalled()
	})

	test("a check that fails on our side can be tried again", async () => {
		let broken = true
		const real = fakeHandlers["oauthServer:previewAuthorizationRequest"]
		const { screen } = await showApp(
			world({
				handlers: {
					"oauthServer:previewAuthorizationRequest": (ctx, args) => {
						if (broken) throw new Error("boom at handler (../convex/oauthServer.ts:1)")
						return real?.(ctx, args)
					},
				},
			}),
		)
		await expect
			.element(screen.getByRole("heading", { name: "Buna couldn't check this app" }))
			.toBeVisible()
		expect(screen.container.textContent).not.toContain("boom")
		broken = false
		await screen.getByRole("button").click()
		await expect
			.element(screen.getByRole("heading", { name: "Let this app use your Buna?" }))
			.toBeVisible()
	})

	test("an answer that fails is said on the page, and the person stays", async () => {
		const { screen, leave, button } = await showApp(
			world({
				handlers: {
					"oauthServer:denyAuthorizationRequest": () => {
						throw new Error("Server Error")
					},
				},
			}),
		)
		await button("Not now").click()
		await expect
			.element(screen.getByRole("alert").last())
			.toHaveTextContent("Something failed on our side, so try again in a minute.")
		await expect.element(button("Not now")).toBeEnabled()
		expect(leave).not.toHaveBeenCalled()
	})
})

describe("a tool in a terminal asks to sign in", () => {
	const showDevice = (setup: ReturnType<typeof world>, code?: string) =>
		show(setup, (go) => <ApproveDeviceScreen code={code} go={go} />)
	const row = (setup: ReturnType<typeof world>) => setup.fake.db.all("deviceAuthCodes")[0]

	test("its code, a name and looking only are what is approved", async () => {
		const setup = world()
		const { screen } = await showDevice(setup, DEVICE_CODE)
		await expect.element(screen.getByText(/^Request from buna-cli\./)).toBeVisible()
		await expect.element(screen.getByText("ana@example.com")).toBeVisible()
		await expectNoAxeViolations(screen.container)
		await screen.getByLabelText("Token label").fill("Kitchen laptop")
		await screen.getByText("Read-only").click()
		await screen.getByRole("button", { name: "Approve device" }).click()
		await expect.element(screen.getByRole("heading", { name: "Device approved" })).toBeVisible()
		await expect
			.element(screen.getByText(/Kitchen laptop can now access Ana's Kitchen/))
			.toBeVisible()
		expect(row(setup)).toMatchObject({
			status: "approved",
			tokenClass: "readonly",
			tokenLabel: "Kitchen laptop",
			householdId: setup.household.householdId,
		})
	})

	test("a code typed with a dash and small letters is the same code, and Deny says no", async () => {
		const setup = world()
		const { screen } = await showDevice(setup)
		await expect.element(screen.getByRole("button", { name: "Approve device" })).toBeDisabled()
		await screen.getByLabelText("User code").fill("abc-234")
		await screen.getByRole("button", { name: "Deny" }).click()
		await expect.element(screen.getByRole("heading", { name: "Device denied" })).toBeVisible()
		expect(row(setup)?.status).toBe("denied")
	})

	test("Enter after the code approves nothing: the person reads what for, then presses", async () => {
		const setup = world()
		const { screen } = await showDevice(setup)
		await screen.getByLabelText("User code").fill(DEVICE_CODE)
		await expect.element(screen.getByRole("button", { name: "Approve device" })).toBeEnabled()
		await userEvent.keyboard("{Enter}")
		await expect
			.element(screen.getByRole("heading", { name: "Approve device access" }))
			.toBeVisible()
		expect(row(setup)?.status).toBe("pending")
	})

	test("a page opened again after the answer says the code was answered", async () => {
		const setup = world()
		setup.fake.db.patch(String(row(setup)?._id), { status: "approved" })
		const { screen } = await showDevice(setup, DEVICE_CODE)
		await expect.element(screen.getByText("That code has already been answered.")).toBeVisible()
	})

	test("the address a tool prints opens with no code in it", async () => {
		const screen = await render(<DemoApp path="/device" />)
		await expect
			.element(screen.getByRole("heading", { name: "Approve device access" }))
			.toBeVisible()
		await expect.element(screen.getByLabelText("User code")).toHaveValue("")
	})

	test("a code nobody is waiting for can't be approved", async () => {
		const { screen } = await showDevice(world(), "ZZZ999")
		await expect.element(screen.getByText(/That code isn't right/)).toBeVisible()
		await expect.element(screen.getByRole("button", { name: "Approve device" })).toBeDisabled()
		await expect.element(screen.getByRole("button", { name: "Deny" })).toBeDisabled()
		await expectNoAxeViolations(screen.container)
	})

	test("signed out, sign-in leads back to the code", async () => {
		const { go } = await showDevice(world({ signedIn: false }), DEVICE_CODE)
		await vi.waitFor(() =>
			expect(go).toHaveBeenCalledWith(
				`/sign-in?next=${encodeURIComponent(`/device?code=${DEVICE_CODE}`)}`,
			),
		)
	})
})
