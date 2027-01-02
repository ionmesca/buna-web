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
import { afterEach, beforeAll, describe, expect, test, vi } from "vitest"
import { type Locator, page, userEvent } from "vitest/browser"
import { render } from "vitest-browser-react"
import { ActionsProvider, createRegistry, createRunner } from "@/actions"
import {
	type AuthPort,
	api,
	BackendProvider,
	type BackendRuntime,
	querySpec,
	realClock,
	useBackendQuery,
} from "@/backend"
import {
	createFakeBackend,
	FAKE_SIGN_IN_CODE,
	type FakeDb,
	type FakeHandler,
	type FakeHandlers,
	fakeHandlers,
} from "@/backend/fake"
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
import { useReportTimeZone, useSessionGate } from "../data"
import { sessionActions } from "../index"
import { ClaimScreen } from "./ClaimScreen"
import { JoinScreen } from "./JoinScreen"
import { GateView, useGo } from "./SessionGate"
import { SignInScreen } from "./SignInScreen"
import { RESEND_AFTER_MS } from "./use-code-form"

const now = () => Date.now()

// Waits here are on events, not on time, so a busy machine only makes a test slower: the fake answers
// with no latency; a test that needs a write in flight holds it (fake.hold) and releases it itself;
// navigations and backend answers are awaited as promises, not polled for; and every session handler
// loads before the first test, so no wait includes fetching a module.
beforeAll(async () => {
	await Promise.all(sessionActions.map((action) => action.load()))
})

function deferred<T = void>() {
	let settle: (value: T) => void = () => {}
	const promise = new Promise<T>((resolve) => {
		settle = resolve
	})
	const handle = {
		promise,
		done: false,
		resolve(value: T) {
			handle.done = true
			settle(value)
		},
	}
	return handle
}

/** The registered fake for `name`, telling `answered` how many calls it has answered so far. */
function counted(name: string, answered: (count: number) => void): FakeHandlers {
	const real = fakeHandlers[name] as FakeHandler
	let count = 0
	return {
		[name]: (ctx, args) => {
			try {
				return real(ctx, args)
			} finally {
				answered(++count)
			}
		},
	}
}

function world(seed?: (db: FakeDb) => void, handlers: FakeHandlers = {}) {
	const fake = createFakeBackend({
		handlers: { ...fakeHandlers, ...sessionReadFakes, ...handlers },
	})
	seed?.(fake.db)
	return fake
}

type Fake = ReturnType<typeof world>

async function show(
	fake: Fake,
	ui: (go: (to: string) => void) => ReactNode,
	container?: HTMLElement,
	social?: AuthPort["signInSocial"],
	returned?: AuthPort["getSnapshot"],
	mode: BackendRuntime["mode"] = "fake",
) {
	const auth = {
		...fakeAuthOver(fake.db),
		...(social ? { signInSocial: social } : {}),
		...(returned ? { getSnapshot: returned } : {}),
	}
	const runtime: BackendRuntime = {
		mode,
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
	// `went` settles with the page's first navigation, so a test awaits it instead of polling.
	const first = deferred<string>()
	const go = vi.fn<(to: string) => void>((to) => first.resolve(to))
	const screen = await render(
		<div data-density="comfortable">
			<BackendProvider runtime={runtime}>
				<ActionsProvider runner={runner}>{ui(go)}</ActionsProvider>
			</BackendProvider>
		</div>,
		container ? { container } : undefined,
	)
	return { screen, go, auth, runner, went: first.promise }
}

async function expectNoAxeViolations(element: HTMLElement) {
	const results = await axe.run(element, {
		runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
	})
	expect(results.violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`)).toEqual([])
}

type Scope = Pick<Locator, "getByLabelText">

const field = (screen: Scope, label: string) => screen.getByLabelText(label, { exact: true })

const KITCHEN = "Your kitchen, planned"

/** What the table beside the form is doing: its dishes, and what its stage says of it. */
function table(screen: { container: HTMLElement }) {
	const stage = screen.container.querySelector<HTMLElement>(".si-stage")
	if (!stage) throw new Error("no table on this page")
	return {
		dishes: () => stage.querySelectorAll(".si-dish[data-on]").length,
		is: (name: string) => stage.dataset[name],
	}
}

describe("hosted social sign-in", () => {
	const hosted = (invite = false) =>
		world((db) => {
			db.insert("instance", { edition: "cloud" })
			if (invite) seedInvite(db, seedHousehold(db), { now: now() })
		})

	test("hosted sign-in puts Google, then Apple, then a code by email, and no password", async () => {
		const { screen } = await show(hosted(), (go) => <SignInScreen go={go} />)
		await expect.element(screen.getByRole("button", { name: "Continue with Google" })).toBeVisible()
		await expect.element(screen.getByRole("button", { name: "Continue with Apple" })).toBeVisible()
		const labels = Array.from(screen.container.querySelectorAll("button")).map(
			(button) => button.textContent,
		)
		expect(labels.slice(0, 2)).toEqual(["Continue with Google", "Continue with Apple"])
		await expect.element(screen.getByText("or", { exact: true })).toBeVisible()
		await expect.element(field(screen, "Email")).toBeVisible()
		await expect.element(screen.getByRole("button", { name: "Email me a code" })).toBeVisible()
		expect(screen.container.querySelector("input[name=password]")).toBeNull()
		expect(screen.container.textContent).not.toContain("password")
		await expectNoAxeViolations(screen.container)
	})

	test("?password=1 puts the password form in place of the code on hosted", async () => {
		const fake = world((db) => {
			db.insert("instance", { edition: "cloud" })
			seedAccounts(db, seedHousehold(db))
		})
		const { screen, went } = await show(fake, (go) => (
			<SignInScreen withPassword next="/library" go={go} />
		))
		await expect.element(screen.getByRole("button", { name: "Continue with Google" })).toBeVisible()
		expect(screen.container.textContent).not.toContain("Email me a code")
		await field(screen, "Email").fill("ana@example.com")
		await field(screen, "Password").fill(FIXTURE_PASSWORD)
		await expectNoAxeViolations(screen.container)
		await screen.getByRole("button", { name: "Sign in", exact: true }).click()
		expect(await went).toBe("/library")
	})

	test("hosted signed-out invite offers both providers and keeps the email sign-in return", async () => {
		const { screen, went } = await show(hosted(true), (go) => (
			<JoinScreen token={INVITE_TOKEN} go={go} />
		))
		await expect.element(screen.getByRole("button", { name: "Continue with Apple" })).toBeVisible()
		await expect.element(screen.getByRole("button", { name: "Continue with Google" })).toBeVisible()
		await screen.getByRole("button", { name: "Sign in to join" }).click()
		expect(await went).toBe(`/sign-in?next=${encodeURIComponent(`/join?token=${INVITE_TOKEN}`)}`)
		await expectNoAxeViolations(screen.container)
	})

	test("a provider waits without a competing sign-in, then shows an inline error and can retry", async () => {
		const sent = deferred<{ provider: string; next?: string }>()
		const answer = deferred<Awaited<ReturnType<AuthPort["signInSocial"]>>>()
		const { screen } = await show(
			hosted(),
			(go) => <SignInScreen next="/library" go={go} />,
			undefined,
			async (input) => {
				sent.resolve(input)
				return answer.promise
			},
		)
		await screen.getByRole("button", { name: "Continue with Apple" }).click()
		expect(await sent.promise).toEqual({ provider: "apple", next: "/library" })
		await expect
			.element(screen.getByRole("button", { name: "Continuing with Apple…" }))
			.toBeDisabled()
		await expect
			.element(screen.getByRole("button", { name: "Continue with Google" }))
			.toBeDisabled()
		await expect.element(screen.getByRole("button", { name: "Email me a code" })).toBeDisabled()
		answer.resolve({
			ok: false,
			code: "unreachable",
			message: "We couldn't reach Buna. Check your connection and try again.",
		})
		await expect
			.element(screen.getByRole("alert"))
			.toHaveTextContent("We couldn't reach Buna. Check your connection and try again.")
		await expect.element(screen.getByRole("button", { name: "Continue with Google" })).toBeEnabled()
		await screen.getByRole("button", { name: "Continue with Google" }).click()
		await expect
			.element(screen.getByRole("alert"))
			.toHaveTextContent("We couldn't reach Buna. Check your connection and try again.")
		await expectNoAxeViolations(screen.container)
	})

	test("back from the provider by the browser's Back, every way in can be used again", async () => {
		const { screen } = await show(
			hosted(),
			(go) => <SignInScreen go={go} />,
			undefined,
			async () => ({ ok: true }),
		)
		await screen.getByRole("button", { name: "Continue with Google" }).click()
		const away = screen.getByRole("button", { name: "Continuing with Google…" })
		await expect.element(away).toBeDisabled()
		// The page is only left once the provider answered, so it can only come back after that.
		await expect
			.poll(() => {
				window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }))
				return screen.container.textContent
			})
			.not.toContain("Continuing with Google…")
		for (const name of ["Continue with Google", "Continue with Apple", "Email me a code"])
			await expect.element(screen.getByRole("button", { name })).toBeEnabled()
	})

	test.each(["apple", "google"] as const)(
		"%s keeps the invite return during social sign-in",
		async (provider) => {
			const sent = deferred<{ provider: string; next?: string }>()
			const { screen } = await show(
				hosted(true),
				(go) => <JoinScreen token={INVITE_TOKEN} go={go} />,
				undefined,
				async (input) => {
					sent.resolve(input)
					return { ok: true }
				},
			)
			await screen
				.getByRole("button", {
					name: provider === "apple" ? "Continue with Apple" : "Continue with Google",
				})
				.click()
			expect(await sent.promise).toEqual({ provider, next: `/join?token=${INVITE_TOKEN}` })
			await expect
				.element(
					screen.getByRole("button", {
						name: provider === "apple" ? "Continuing with Apple…" : "Continuing with Google…",
					}),
				)
				.toBeDisabled()
		},
	)

	test("an invite waits for its provider before offering email sign-in again", async () => {
		const answer = deferred<Awaited<ReturnType<AuthPort["signInSocial"]>>>()
		const { screen, went } = await show(
			hosted(true),
			(go) => <JoinScreen token={INVITE_TOKEN} go={go} />,
			undefined,
			async () => answer.promise,
		)
		try {
			await screen.getByRole("button", { name: "Continue with Google" }).click()
			await expect
				.element(screen.getByRole("button", { name: "Continuing with Google…" }))
				.toBeDisabled()
			await expect.element(screen.getByRole("button", { name: "Sign in to join" })).toBeDisabled()
		} finally {
			answer.resolve({
				ok: false,
				code: "auth_failed",
				message: "Signing in didn't work, so try again in a minute.",
			})
		}
		await expect.element(screen.getByRole("button", { name: "Sign in to join" })).toBeEnabled()
		await screen.getByRole("button", { name: "Sign in to join" }).click()
		expect(await went).toBe(`/sign-in?next=${encodeURIComponent(`/join?token=${INVITE_TOKEN}`)}`)
	})

	test("a returning sign-in disables controls while its session is verified", async () => {
		const returning = { status: "loading", socialReturn: "verifying" } as const
		const { screen } = await show(
			hosted(),
			(go) => <SignInScreen next="/join?token=fixture-invite" go={go} />,
			undefined,
			undefined,
			() => returning,
		)
		await expect.element(screen.getByRole("button", { name: "Continue with Apple" })).toBeDisabled()
		await expect
			.element(screen.getByRole("button", { name: "Continue with Google" }))
			.toBeDisabled()
		await expect.element(screen.getByRole("button", { name: "Email me a code" })).toBeDisabled()
		await expect.element(field(screen, "Email")).toBeDisabled()
	})

	test("a failed returning sign-in shows its inline error and retries the same invite", async () => {
		const failed = { status: "signedOut", socialReturn: "failed" } as const
		const sent = deferred<{ provider: string; next?: string }>()
		const { screen } = await show(
			hosted(),
			(go) => <SignInScreen next="/join?token=fixture-invite" go={go} />,
			undefined,
			async (input) => {
				sent.resolve(input)
				return { ok: true }
			},
			() => failed,
		)
		await expect
			.element(screen.getByRole("alert"))
			.toHaveTextContent("That sign-in didn't finish. Try again.")
		await screen.getByRole("button", { name: "Continue with Google" }).click()
		expect(await sent.promise).toEqual({ provider: "google", next: "/join?token=fixture-invite" })
		await expectNoAxeViolations(screen.container)
	})

	test("provider callback refusal is explained on sign-in, and the host's log hears of it once", async () => {
		const heard = vi.fn()
		vi.stubGlobal("bunaTrouble", heard)
		const { screen } = await show(hosted(), (go) => <SignInScreen authError go={go} />)
		await expect
			.element(screen.getByRole("alert"))
			.toHaveTextContent("Signing in didn't work, so try again in a minute.")
		expect(heard.mock.calls).toEqual([["said", null, "code-auth_refused"]])
		vi.unstubAllGlobals()
	})

	test("self-host sign-in and join keep their password doors without social buttons", async () => {
		const fake = world((db) => {
			db.insert("instance", { edition: "self_host" })
			seedInvite(db, seedHousehold(db), { now: now() })
		})
		const signIn = await show(fake, (go) => <SignInScreen go={go} />)
		await expect.element(field(signIn.screen, "Email")).toBeVisible()
		expect(signIn.screen.container.textContent).not.toContain("Continue with")
		await signIn.screen.unmount()
		const join = await show(fake, (go) => <JoinScreen token={INVITE_TOKEN} go={go} />)
		await expect.element(field(join.screen, "Your name")).toBeVisible()
		expect(join.screen.container.textContent).not.toContain("Continue with")
	})
})

describe("hosted email code sign-in", () => {
	const hostedAccounts = (options?: Record<string, boolean>) =>
		world((db) => {
			db.insert("instance", { edition: "cloud" })
			if (options) db.insert("signInOptions", options)
			seedAccounts(db, seedHousehold(db))
		})

	test("emails a code, signs in as soon as the sixth digit lands, and goes on", async () => {
		const { screen, went } = await show(hostedAccounts(), (go) => (
			<SignInScreen next="/library" go={go} />
		))
		await field(screen, "Email").fill("ana@example.com")
		await screen.getByRole("button", { name: "Email me a code" }).click()
		await expect.element(screen.getByText(/We sent a code to/)).toBeVisible()
		await expect
			.element(screen.getByRole("button", { name: "Continue with Google" }))
			.not.toBeInTheDocument()
		await expect.element(field(screen, "Code")).toHaveFocus()
		await expect.element(screen.getByRole("button", { name: "Send a new code" })).toBeDisabled()
		await expectNoAxeViolations(screen.container)
		await field(screen, "Code").fill(FAKE_SIGN_IN_CODE)
		expect(await went).toBe("/library")
		// Signing in sends the screen on before the code's own answer returns to the form.
		await expect.poll(() => window.localStorage.getItem("buna.lastSignInMethod")).toBe("email")
	})

	test("a wrong code says so, clears the field and keeps the person on the code step", async () => {
		const { screen, go } = await show(hostedAccounts(), (go) => <SignInScreen go={go} />)
		await field(screen, "Email").fill("ana@example.com")
		await screen.getByRole("button", { name: "Email me a code" }).click()
		await field(screen, "Code").fill("000000")
		await expect
			.element(screen.getByRole("alert"))
			.toHaveTextContent("That code isn't right. Check it and try again.")
		await expect.element(field(screen, "Code")).toHaveValue("")
		await screen.getByRole("button", { name: "Use another email" }).click()
		await expect.element(field(screen, "Email")).toHaveValue("ana@example.com")
		expect(go).not.toHaveBeenCalled()
	})

	/** The code step, reached, with the auth calls in the test's hands. */
	async function atTheCode(next?: string) {
		const shown = await show(hostedAccounts(), (go) => <SignInScreen next={next} go={go} />)
		await field(shown.screen, "Email").fill("ana@example.com")
		await shown.screen.getByRole("button", { name: "Email me a code" }).click()
		await expect.element(field(shown.screen, "Code")).toHaveFocus()
		return shown
	}

	test("a code copied with a space in it signs in, back to the agent that asked", async () => {
		const asked = "/authorize?client_id=Meal+Helper&state=abc"
		const { screen, went } = await atTheCode(asked)
		await field(screen, "Code").fill("123 456")
		expect(await went).toBe(asked)
	})

	test("while the code is checked the page says so and the digits stay as they are", async () => {
		const { screen, auth, went } = await atTheCode()
		const held = deferred()
		const real = auth.signInWithCode
		auth.signInWithCode = async (input) => {
			await held.promise
			return real(input)
		}
		await field(screen, "Code").fill(FAKE_SIGN_IN_CODE)
		await expect.element(screen.getByText("Signing in…")).toBeVisible()
		await expect.element(field(screen, "Code")).toHaveAttribute("readonly")
		await expect.element(field(screen, "Code")).toHaveValue(FAKE_SIGN_IN_CODE)
		await expectNoAxeViolations(screen.container)
		held.resolve()
		expect(await went).toBe("/")
	})

	test("the code already here still signs in when sending a new one fails", async () => {
		// Every look at the clock is half a minute later, so a new code can be asked for at once.
		let clock = Date.now()
		const late = vi.spyOn(Date, "now").mockImplementation(() => {
			clock += RESEND_AFTER_MS
			return clock
		})
		try {
			const { screen, auth, went } = await atTheCode()
			const held = deferred()
			auth.sendSignInCode = async () => {
				await held.promise
				return { ok: false, code: "auth_failed", message: "No mail today." }
			}
			await screen.getByRole("button", { name: "Send a new code" }).click()
			await field(screen, "Code").fill(FAKE_SIGN_IN_CODE)
			held.resolve()
			expect(await went).toBe("/")
		} finally {
			late.mockRestore()
		}
	})

	test("every digit puts a dish on the table, and a wrong code clears it", async () => {
		const { screen } = await atTheCode()
		const guests = table(screen)
		expect(guests.is("hungry")).toBe("")
		expect(guests.is("snail")).toBe("coming")
		await field(screen, "Code").fill("123")
		await expect.poll(guests.dishes).toBe(3)
		expect(guests.is("hungry")).toBeUndefined()
		await field(screen, "Code").fill("000000")
		await expect.element(screen.getByRole("alert")).toBeVisible()
		await expect.poll(guests.dishes).toBe(0)
		await screen.getByRole("button", { name: "Use another email" }).click()
		await expect.poll(() => guests.is("snail")).toBe("away")
		// Going back, the title is on the page again.
		await expect.element(screen.getByRole("heading", { name: KITCHEN })).toBeVisible()
	})

	test("signed in, the page stays as it is until the next one is here", async () => {
		const { screen, went } = await atTheCode()
		await field(screen, "Code").fill(FAKE_SIGN_IN_CODE)
		await went
		// Nothing navigates in this test, as while the next page still loads.
		await expect.poll(() => window.localStorage.getItem("buna.lastSignInMethod")).toBe("email")
		await expect.element(screen.getByText("Signing in…")).toBeVisible()
		await expect.element(field(screen, "Code")).toHaveAttribute("readonly")
		expect(table(screen).dishes()).toBe(6)
		expect(table(screen).is("snail")).toBe("here")
	})

	test("accepted, the page says so until the session is here, and offers nothing else meanwhile", async () => {
		const nobody = { status: "signedOut" } as const
		const { screen } = await show(
			hostedAccounts(),
			(go) => <SignInScreen go={go} />,
			undefined,
			undefined,
			() => nobody,
		)
		await field(screen, "Email").fill("ana@example.com")
		await screen.getByRole("button", { name: "Email me a code" }).click()
		await field(screen, "Code").fill(FAKE_SIGN_IN_CODE)
		await expect.poll(() => window.localStorage.getItem("buna.lastSignInMethod")).toBe("email")
		await expect.element(screen.getByText("Signing in…")).toBeVisible()
		await expect.element(field(screen, "Code")).toHaveAttribute("readonly")
	})

	test("the ways in can't be read for a moment at the code: afterwards all of them are here again", async () => {
		const fake = hostedAccounts()
		const { screen } = await show(fake, (go) => <SignInScreen go={go} />)
		await field(screen, "Email").fill("ana@example.com")
		await screen.getByRole("button", { name: "Email me a code" }).click()
		await field(screen, "Code").fill("12")
		await expect.poll(() => table(screen).dishes()).toBe(2)
		fake.failQuery("signInOptions:get", new Error("Server Error"))
		fake.refresh()
		await expect.element(field(screen, "Code")).not.toBeInTheDocument()
		fake.failQuery("signInOptions:get", undefined)
		fake.refresh()
		await expect.element(screen.getByRole("button", { name: "Continue with Google" })).toBeEnabled()
		await expect.element(screen.getByRole("heading", { name: KITCHEN })).toBeVisible()
		expect(table(screen).dishes()).toBe(0)
	})

	test("only someone sent here by an agent reads that signing in makes a household", async () => {
		const line = "New here? Signing in creates your household."
		const plain = await show(hostedAccounts(), (go) => <SignInScreen go={go} />)
		await expect.element(field(plain.screen, "Email")).toBeVisible()
		expect(plain.screen.container.textContent).not.toContain(line)
		await plain.screen.unmount()
		const { screen } = await show(hostedAccounts(), (go) => (
			<SignInScreen next="/authorize?client_id=Meal+Helper" go={go} />
		))
		await expect.element(screen.getByText(line)).toBeVisible()
	})

	test("an empty or malformed email is named before any code is sent", async () => {
		const { screen } = await show(hostedAccounts(), (go) => <SignInScreen go={go} />)
		await screen.getByRole("button", { name: "Email me a code" }).click()
		await expect.element(screen.getByText("Enter your email address.")).toBeVisible()
		await field(screen, "Email").fill("ana")
		await screen.getByRole("button", { name: "Email me a code" }).click()
		await expect.element(screen.getByText("Enter a valid email address.")).toBeVisible()
	})

	test("the way in used last on this browser says so, without changing its name", async () => {
		window.localStorage.setItem("buna.lastSignInMethod", "apple")
		try {
			const { screen } = await show(hostedAccounts(), (go) => <SignInScreen go={go} />)
			const apple = screen.getByRole("button", { name: "Continue with Apple", exact: true })
			await expect.element(apple).toMatchTextContent("Last used")
			await expect.element(apple).toHaveAccessibleDescription("You signed in this way last time.")
		} finally {
			window.localStorage.removeItem("buna.lastSignInMethod")
		}
	})

	test("a deployment without codes or Apple shows Google, and the password form when asked", async () => {
		const fake = hostedAccounts({ google: true, apple: false, emailCode: false })
		const only = await show(fake, (go) => <SignInScreen go={go} />)
		await expect
			.element(only.screen.getByRole("button", { name: "Continue with Google" }))
			.toBeVisible()
		expect(only.screen.container.textContent).not.toContain("Continue with Apple")
		expect(only.screen.container.textContent).not.toContain("Email me a code")
		expect(only.screen.container.querySelector("input")).toBeNull()
		await only.screen.unmount()
		const { screen, went } = await show(fake, (go) => <SignInScreen withPassword go={go} />)
		await field(screen, "Email").fill("ana@example.com")
		await field(screen, "Password").fill(FIXTURE_PASSWORD)
		await screen.getByRole("button", { name: "Sign in", exact: true }).click()
		expect(await went).toBe("/")
	})
})

describe("ways in before the backend answers", () => {
	/** This Buna again, now answering only after `latencyMs`. */
	const slow = (seed: (db: FakeDb) => void) => {
		const fake = createFakeBackend({
			latencyMs: 400,
			handlers: { ...fakeHandlers, ...sessionReadFakes },
		})
		seed(fake.db)
		return fake
	}

	test("a browser that has seen this Buna draws its ways in at once, then follows the live answer", async () => {
		const cloud = (db: FakeDb) => db.insert("instance", { edition: "cloud" })
		const fresh = await show(slow(cloud), (go) => <SignInScreen go={go} />)
		expect(fresh.screen.container.textContent).not.toContain("Continue with")
		await expect
			.element(fresh.screen.getByRole("button", { name: "Continue with Apple" }))
			.toBeVisible()
		await fresh.screen.unmount()
		const { screen } = await show(
			slow((db) => {
				cloud(db)
				db.insert("signInOptions", { google: true, apple: false, emailCode: true })
			}),
			(go) => <SignInScreen go={go} />,
		)
		expect(screen.container.textContent).toContain("Continue with Google")
		expect(screen.container.textContent).toContain("Continue with Apple")
		await expect
			.element(screen.getByRole("button", { name: "Continue with Apple" }))
			.not.toBeInTheDocument()
		await expect.element(screen.getByRole("button", { name: "Continue with Google" })).toBeVisible()
	})

	test("a self-hosted Buna seen before draws its password form at once", async () => {
		const selfHost = (db: FakeDb) => db.insert("instance", { edition: "self_host" })
		const first = await show(slow(selfHost), (go) => <SignInScreen go={go} />)
		await expect.element(field(first.screen, "Password")).toBeVisible()
		await first.screen.unmount()
		const { screen } = await show(slow(selfHost), (go) => <SignInScreen go={go} />)
		expect(screen.container.querySelector("input[name=password]")).not.toBeNull()
		expect(screen.container.textContent).not.toContain("Continue with")
	})
})

describe("Google One Tap", () => {
	const offered: FakeHandlers = {
		"signInOptions:get": () => ({
			google: true,
			apple: true,
			emailCode: true,
			googleOneTapClientId: "fixture-client",
		}),
	}
	const hosted = () => world((db) => db.insert("instance", { edition: "cloud" }), offered)

	/** Google's script, already on the page: what the screen last asked One Tap to do. */
	function googleOnPage() {
		let asked: Record<string, unknown> | undefined
		window.google = {
			accounts: {
				id: {
					initialize: (options) => {
						asked = options
					},
					prompt() {},
					cancel() {},
				},
			},
		}
		return () => asked
	}

	test("signs a returning Google user straight back in, but not after they signed out here", async () => {
		const asked = googleOnPage()
		window.localStorage.setItem("buna.lastSignInMethod", "google")
		try {
			const first = await show(hosted(), (go) => <SignInScreen go={go} />)
			await expect.poll(() => asked()?.auto_select).toBe(true)
			expect(asked()).toMatchObject({ client_id: "fixture-client", use_fedcm_for_prompt: true })
			expect(await first.runner.run("sign_out", {}, { source: "pointer" })).toMatchObject({
				ok: true,
			})
			await first.screen.unmount()
			await show(hosted(), (go) => <SignInScreen go={go} />)
			await expect.poll(() => asked()?.auto_select).toBe(false)
		} finally {
			delete window.google
			window.localStorage.clear()
		}
	})

	test("asks first when the way in last time was not Google", async () => {
		const asked = googleOnPage()
		window.localStorage.setItem("buna.lastSignInMethod", "apple")
		try {
			await show(hosted(), (go) => <SignInScreen go={go} />)
			await expect.poll(() => asked()?.auto_select).toBe(false)
		} finally {
			delete window.google
			window.localStorage.clear()
		}
	})
})

describe("sign in", () => {
	const seeded = () => world((db) => seedAccounts(db, seedHousehold(db)))

	test("signs in and goes on to where the person was headed", async () => {
		const { screen, went } = await show(seeded(), (go) => (
			<SignInScreen next="/library?x=1" go={go} />
		))
		await expect.element(screen.getByRole("img", { name: "Buna" })).toBeVisible()
		await expect.element(screen.getByRole("heading", { name: KITCHEN })).toBeVisible()
		await field(screen, "Email").fill("ana@example.com")
		await field(screen, "Password").fill(FIXTURE_PASSWORD)
		await screen.getByRole("button", { name: "Sign in", exact: true }).click()
		expect(await went).toBe("/library?x=1")
	})

	test("a return path that leaves the app goes home instead", async () => {
		const { screen, went } = await show(seeded(), (go) => (
			<SignInScreen next="//elsewhere.example" go={go} />
		))
		await field(screen, "Email").fill("ana@example.com")
		await field(screen, "Password").fill(FIXTURE_PASSWORD)
		await screen.getByRole("button", { name: "Sign in", exact: true }).click()
		expect(await went).toBe("/")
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
		await expect.element(other.screen.getByRole("heading", { name: KITCHEN })).toBeVisible()
		expect(other.screen.container.textContent).not.toContain("Forgot your password")
	})

	const withCodes = () =>
		world((db) => {
			db.insert("instance", { edition: "self_host", claimed: false })
			db.insert("signInOptions", { google: false, apple: false, emailCode: true })
			seedAccounts(db, seedHousehold(db))
		})

	test("while the password is checked no code can be asked for, and a refusal is read", async () => {
		const { screen, auth } = await show(withCodes(), (go) => <SignInScreen go={go} />)
		const held = deferred()
		const real = auth.signInEmail
		auth.signInEmail = async (input) => {
			await held.promise
			return real(input)
		}
		await screen.getByLabelText("Email", { exact: true }).first().fill("ana@example.com")
		await field(screen, "Password").fill("not the password")
		await screen.getByRole("button", { name: "Sign in", exact: true }).click()
		await expect.element(screen.getByRole("button", { name: "Email me a code" })).toBeDisabled()
		expect(table(screen).dishes()).toBe(6)
		held.resolve()
		await expect
			.element(screen.getByRole("alert"))
			.toHaveTextContent("That email and password don't match.")
		await expect.poll(table(screen).dishes).toBe(0)
		await expect.element(screen.getByRole("button", { name: "Email me a code" })).toBeEnabled()
	})

	test("the longest form fits a low, wide window: the page grows and nothing is cut", async () => {
		await page.viewport(1280, 560)
		try {
			const { screen } = await show(withCodes(), (go) => <SignInScreen go={go} />)
			await screen.getByRole("button", { name: "Sign in", exact: true }).click()
			await expect.element(screen.getByText("Enter your password.")).toBeVisible()
			const box = (element: Element) => element.getBoundingClientRect()
			const main = screen.container.querySelector("main") as HTMLElement
			const last = screen.getByRole("button", { name: "Email me a code" }).element()
			const name = screen.getByRole("img", { name: "Buna" }).element()
			const title = screen.getByRole("heading", { name: KITCHEN }).element()
			expect(box(last).bottom).toBeLessThan(box(main).bottom)
			expect(box(title).top).toBeGreaterThan(box(name).bottom)
		} finally {
			await page.viewport(414, 896)
		}
	})

	test("the guests shut their eyes for a password and two peek when it is shown", async () => {
		const { screen } = await show(seeded(), (go) => <SignInScreen go={go} />)
		await expect.element(field(screen, "Password")).toBeVisible()
		const guests = table(screen)
		await field(screen, "Password").click()
		await expect.poll(() => guests.is("eyes")).toBe("shut")
		await screen.getByRole("button", { name: "Show password" }).click()
		await expect.poll(() => guests.is("eyes")).toBe("peek")
		// Showing it doesn't take the person out of the field, in Safari either.
		await expect.element(field(screen, "Password")).toHaveFocus()
		await field(screen, "Email").click()
		await expect.poll(() => guests.is("eyes")).toBe("open")
		await expect.poll(() => guests.is("leaning")).toBe("")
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
		const { screen, auth, went } = await show(fake, (go) => (
			<ClaimScreen token={CLAIM_TOKEN} go={go} />
		))
		await expect.element(screen.getByRole("heading", { name: "Claim your Buna" })).toBeVisible()
		await fillClaim(screen)
		await expectNoAxeViolations(screen.container)
		await screen.getByRole("button", { name: "Claim this Buna" }).click()
		expect(await went).toBe("/onboarding/welcome")
		expect(auth.getSnapshot()).toMatchObject({ status: "signedIn", user: { email: OWNER.email } })
	})

	test("while a claim is sent the button reads Claiming… and a second press makes nothing more", async () => {
		let claims = 0
		const fake = world(
			(db) => seedClaim(db, { now: now() }),
			counted("selfHost:claimOwner", (count) => {
				claims = count
			}),
		)
		const { screen, go, went } = await show(fake, (go) => (
			<ClaimScreen token={CLAIM_TOKEN} go={go} />
		))
		await fillClaim(screen)
		const release = fake.hold() // the claim stays in flight until released
		await screen.getByRole("button", { name: "Claim this Buna" }).click()
		const pending = screen.getByRole("button", { name: "Claiming…" })
		await expect.element(pending).toBeDisabled()
		await field(screen, "Password").click()
		await userEvent.keyboard("{Enter}")
		release()
		expect(await went).toBe("/onboarding/welcome")
		await fake.settle() // a second claim, had one been sent, was held with the first
		expect(claims).toBe(1)
		expect(go).toHaveBeenCalledTimes(1)
		expect(fake.db.all("users")).toHaveLength(1)
	})

	test("two tabs claim at once: one wins, the other is told it was just claimed", async () => {
		const fake = world((db) => seedClaim(db, { now: now() }))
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
		// Both claims reach the backend before either lands: the fake holds every write until
		// released, and each press waits for its claim to be sent. (Pressing the second tab late, after
		// the first claim had landed, left it waiting for a button already gone.) In one document the
		// two tabs share session's auth link, the last mounted tab's (real tabs have one each), so that
		// tab, B, sends first and wins, and its sign-in lands in its own tab.
		const sent = [deferred(), deferred()]
		type Send = (ref: unknown, args?: unknown) => Promise<unknown>
		const send = fake.client.action.bind(fake.client) as Send
		const sending: Send = (ref, args) => {
			sent.find((claim) => !claim.done)?.resolve()
			return send(ref, args)
		}
		vi.spyOn(fake.client, "action").mockImplementation(sending as typeof fake.client.action)
		const release = fake.hold()
		await tabB.getByRole("button", { name: "Claim this Buna" }).click()
		await sent[0]?.promise
		await tabA.getByRole("button", { name: "Claim this Buna" }).click()
		await sent[1]?.promise
		// A task boundary: every queued microtask has run, so both claims now wait at the held gate,
		// B's first. Released, they land in that order.
		await new Promise((resolve) => setTimeout(resolve, 0))
		release()
		expect(await b.went).toBe("/onboarding/welcome")
		await expect
			.element(tabA.getByRole("heading", { name: "This Buna was just claimed" }))
			.toBeVisible()
		await expect.element(tabA.getByRole("button", { name: "Sign in" })).toBeVisible()
		expect(a.go).not.toHaveBeenCalled()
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
		const { screen, went } = await show(fake, (go) => <JoinScreen token={INVITE_TOKEN} go={go} />)
		await expect.element(screen.getByRole("heading", { name: "Join Ana's Kitchen" })).toBeVisible()
		await expect.element(screen.getByText(/^Ana invited you\./)).toBeVisible()
		await expect.element(field(screen, "Email")).toHaveValue("sam@example.com")
		await field(screen, "Your name").fill("Sam")
		await field(screen, "Password").fill("a long password")
		await expectNoAxeViolations(screen.container)
		await screen.getByRole("button", { name: "Join", exact: true }).click()
		expect(await went).toBe("/")
		const households = (await fake.client.query(
			api.householdMembers.listHouseholdsForUser,
			{},
		)) as Array<{ name: string; isDefault: boolean }>
		expect(households.find((row) => row.isDefault)?.name).toBe("Ana's Kitchen")
	})

	test("the invite this page has just used never reads as one that can't be used", async () => {
		const fake = invited()
		const { screen } = await show(fake, (go) => <JoinScreen token={INVITE_TOKEN} go={go} />)
		await expect.element(field(screen, "Your name")).toBeVisible()
		// The first half of Join on a self-hosted Buna: the account is made, signing in is still to come.
		await fake.client.action(api.selfHost.acceptInviteWithPassword, {
			inviteToken: INVITE_TOKEN,
			name: "Sam",
			email: "sam@example.com",
			password: "a long password",
			attemptId: "attempt-1",
		})
		expect(fake.db.all("householdInvites")[0]).toMatchObject({ status: "accepted" })
		await new Promise((done) => setTimeout(done, 100))
		await expect.element(field(screen, "Your name")).toBeVisible()
		expect(screen.container.querySelector("[data-still-life=clementine]")).not.toBeNull()
		expect(screen.container.querySelector("[data-still-life=peel]")).toBeNull()
	})

	test("signed in: Join accepts the invite", async () => {
		const fake = invited()
		const sam = fake.db.insert("users", { name: "Sam", email: "sam@example.com" })
		fake.db.insert("authAccounts", {
			userId: sam,
			email: "sam@example.com",
			password: FIXTURE_PASSWORD,
		})
		const { screen, auth, went } = await show(fake, (go) => (
			<JoinScreen token={INVITE_TOKEN} go={go} />
		))
		await auth.signInEmail({ email: "sam@example.com", password: FIXTURE_PASSWORD })
		await expect.element(screen.getByText(/Signed in as sam@example.com/)).toBeVisible()
		await screen.getByRole("button", { name: "Join Ana's Kitchen" }).click()
		expect(await went).toBe("/")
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
		expect(a.screen.container.querySelector("[data-still-life=peel]")).not.toBeNull()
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

function Reporter({ entered = true }: { entered?: boolean }) {
	useReportTimeZone(entered)
	return null
}

/** The membership read the gate makes, as its own status, so a test can wait for its failure. */
function MembershipRead() {
	const read = useBackendQuery(querySpec(api.householdMembers.listHouseholdsForUser, {}))
	return <output>{read.status}</output>
}

describe("the household's time zone", () => {
	function reports() {
		const seen: string[] = []
		const real = fakeHandlers["households:reportTimeZone"] as FakeHandler
		const fake = world((db) => void seedHousehold(db), {
			"households:reportTimeZone": (ctx, args) => {
				seen.push((args as { timeZone: string }).timeZone)
				return real(ctx, args)
			},
		})
		return { fake, seen }
	}
	const inZone = (timeZone: string) =>
		vi
			.spyOn(Intl.DateTimeFormat.prototype, "resolvedOptions")
			.mockReturnValue({ timeZone } as Intl.ResolvedDateTimeFormatOptions)
	const comeBack = () => document.dispatchEvent(new Event("visibilitychange"))
	afterEach(() => vi.restoreAllMocks())

	test("is reported on entering, and on return only when it changed", async () => {
		const { fake, seen } = reports()
		inZone("Europe/Berlin")
		await show(fake, () => <Reporter />)
		await vi.waitFor(() => expect(seen).toEqual(["Europe/Berlin"]))
		comeBack()
		inZone("Asia/Tokyo")
		comeBack()
		await vi.waitFor(() => expect(seen).toEqual(["Europe/Berlin", "Asia/Tokyo"]))
		expect(fake.db.all("households").some((row) => row.timeZone === "Asia/Tokyo")).toBe(true)
	})

	test("a browser that hides its place reports nothing", async () => {
		const { fake, seen } = reports()
		const zone = inZone("UTC")
		await show(fake, () => <Reporter />)
		await vi.waitFor(() => expect(zone).toHaveBeenCalled())
		for (const hidden of ["Etc/Unknown", "Atlantic/Reykjavik"]) {
			inZone(hidden)
			comeBack()
		}
		inZone("Europe/Berlin")
		comeBack()
		await vi.waitFor(() => expect(seen).toEqual(["Europe/Berlin"]))
	})

	test("a report that fails is tried again on the next return", async () => {
		let calls = 0
		const fake = world((db) => void seedHousehold(db), {
			"households:reportTimeZone": () => {
				calls += 1
				throw new Error("offline")
			},
		})
		inZone("Europe/Berlin")
		await show(fake, () => <Reporter />)
		await vi.waitFor(() => expect(calls).toBe(1))
		await vi.waitFor(() => {
			comeBack()
			expect(calls).toBe(2)
		})
	})

	test("waits until the person is in", async () => {
		const { fake, seen } = reports()
		inZone("Europe/Berlin")
		await show(fake, () => (
			<>
				<Reporter entered={false} />
				<MembershipRead />
			</>
		))
		await expect.element(page.getByRole("status")).toHaveTextContent("ready")
		expect(seen).toEqual([])
	})
})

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
		const read = await show(fake, () => <MembershipRead />)
		const readStatus = page.elementLocator(read.screen.container).getByRole("status")
		await expect.element(readStatus).toHaveTextContent("ready")
		fake.failQuery("householdMembers:listHouseholdsForUser", new Error("Server Error"))
		fake.failNext("users:ensureMyHousehold", new Error("Server Error")) // writes nothing, re-runs reads
		await fake.client.mutation(api.users.ensureMyHousehold, {}).catch(() => undefined)
		// The failure reaches every reader in the same notification; once it shows, the gate has had it.
		await expect.element(readStatus).toHaveTextContent("error")
		expect(screen.container.textContent).toBe("noHousehold")
	})

	test("redirects replace the page; no household offers a fresh one or account deletion", async () => {
		const started = deferred()
		const fake = world(
			(db) => {
				const sam = db.insert("users", { name: "Sam", email: "sam@example.com" })
				setViewer(db, sam)
			},
			counted("users:ensureMyHousehold", () => started.resolve()),
		)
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
		await started.promise
		expect(await fake.client.query(api.householdMembers.listHouseholdsForUser, {})).toHaveLength(1)
	})

	test("a self-hosted Buna without the assistant has one household: ask for an invite", async () => {
		const fake = world((db) => {
			setViewer(db, db.insert("users", { name: "Sam", email: "sam@example.com" }))
			db.insert("instance", { edition: "self_host" })
			db.insert("chatStatus", { enabled: false })
		})
		const gate = (go: (to: string) => void) => (
			<GateView gate={{ kind: "noHousehold" }} go={go}>
				never
			</GateView>
		)
		const { screen } = await show(fake, gate, undefined, undefined, undefined, "live")
		await expect.element(screen.getByText(/invite link to join/)).toBeVisible()
		await expect.element(screen.getByRole("button", { name: "Delete this account" })).toBeVisible()
		expect(screen.container.textContent).not.toContain("fresh")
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
		const loading = deferred()
		const planReady = deferred()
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
				// A route that takes a moment (a lazy chunk, a loader) keeps the navigation pending: here,
				// until the test lets it finish.
				loader: () => {
					loading.resolve()
					return planReady.promise
				},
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
		await loading.promise // signed in; /plan is loading
		for (let ask = 0; ask < 5; ask++) {
			leave("/")
			await new Promise((resolve) => setTimeout(resolve, 20)) // let the router act on each ask
		}
		planReady.resolve()
		await expect.element(screen.getByText("The plan")).toBeVisible()
		expect(router.state.location.pathname).toBe("/plan")
		expect(navigations).toBeLessThanOrEqual(2)
	})
})
