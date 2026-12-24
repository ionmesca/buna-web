// Hosted presentation on the LOCAL lane. Only two public answers change at the Convex transport
// seam, the edition and the ways in; auth, invites and household reads still use the throwaway
// loopback backend.
import { expect, type Page } from "@playwright/test"
import { LANES, signIn, TEST_OWNER } from "./backend.ts"

/**
 * What heybuna.com offers: both providers, no codes by email, no One Tap. The loopback backend has
 * no provider configured, so its own answer would draw the password-only screen.
 */
const HOSTED_SIGN_IN_OPTIONS = {
	google: true,
	apple: true,
	emailCode: false,
	googleOneTapClientId: null,
}

export async function hostedEdition(page: Page) {
	await page.routeWebSocket(`${LANES.seeded.cloud.replace("http", "ws")}/**`, (socket) => {
		const server = socket.connectToServer()
		const editionQueries = new Set<number>()
		const optionQueries = new Set<number>()
		socket.onMessage((raw) => {
			const message = JSON.parse(String(raw)) as {
				modifications?: { type: string; queryId: number; udfPath?: string }[]
			}
			for (const change of message.modifications ?? []) {
				if (change.udfPath === "selfHost:instanceStatus") editionQueries.add(change.queryId)
				if (change.udfPath === "signInOptions:get") optionQueries.add(change.queryId)
				if (change.type === "Remove") {
					editionQueries.delete(change.queryId)
					optionQueries.delete(change.queryId)
				}
			}
			server.send(raw)
		})
		server.onMessage((raw) => {
			const message = JSON.parse(String(raw)) as {
				modifications?: { type: string; queryId: number; value?: Record<string, unknown> }[]
			}
			for (const change of message.modifications ?? []) {
				if (change.type !== "QueryUpdated") continue
				if (editionQueries.has(change.queryId) && change.value) change.value.edition = "cloud"
				if (optionQueries.has(change.queryId)) change.value = { ...HOSTED_SIGN_IN_OPTIONS }
			}
			socket.send(JSON.stringify(message))
		})
	})
}

export async function localInvite() {
	const owner = await signIn("seeded")
	const { householdId, name } = await owner.query<{ householdId: string; name: string }>(
		"households:getHousehold",
	)
	const { token } = await owner.mutation<{ token: string }>("householdInvites:createInvite", {
		householdId,
		role: "member",
	})
	return { token, name }
}

/** Stand in for the provider only. The returned session belongs to the real LOCAL owner. */
/**
 * This tab started a Google or Apple sign-in, so a `?ott=` it opens is its own return and is taken
 * (src/backend/auth-social-start.ts). For tests that open a return directly instead of clicking.
 */
export async function startedSocialSignIn(page: Page) {
	await page.addInitScript(() => sessionStorage.setItem("buna.socialSignIn", "1"))
}

export async function localSocialReturn(page: Page, provider: "apple" | "google", next: string) {
	const origin = LANES.seeded.origin
	const callback = `${origin}/sign-in?next=${encodeURIComponent(next)}`
	await page.route(`${LANES.seeded.site}/api/auth/sign-in/social`, async (route) => {
		expect(route.request().postDataJSON()).toMatchObject({
			provider,
			callbackURL: callback,
			newUserCallbackURL: callback,
			errorCallbackURL: `${callback}&authError=1`,
		})
		await route.fulfill({ json: { redirect: true, url: `${callback}&ott=local-provider-return` } })
	})
	await page.route(
		`${LANES.seeded.site}/api/auth/cross-domain/one-time-token/verify`,
		async (route) => {
			expect(route.request().postDataJSON()).toEqual({ token: "local-provider-return" })
			const signedIn = await page.request.post(`${LANES.seeded.site}/api/auth/sign-in/email`, {
				headers: { origin, "better-auth-cookie": "" },
				data: { email: TEST_OWNER.email, password: TEST_OWNER.password },
			})
			expect(signedIn.ok()).toBe(true)
			const { token } = (await signedIn.json()) as { token: string }
			const session = await page.request.get(`${LANES.seeded.site}/api/auth/get-session`, {
				headers: { origin, authorization: `Bearer ${token}` },
			})
			expect(session.ok()).toBe(true)
			const cookie = signedIn.headers()["set-better-auth-cookie"] ?? ""
			expect(cookie.includes("session_token=")).toBe(true)
			const restored = (await session.json()) as { session?: { token?: string }; user?: unknown }
			expect(typeof restored.session?.token).toBe("string")
			await route.fulfill({
				json: restored,
				headers: {
					"access-control-allow-origin": origin,
					"access-control-expose-headers": "set-better-auth-cookie",
					"set-better-auth-cookie": cookie,
				},
			})
		},
	)
}
