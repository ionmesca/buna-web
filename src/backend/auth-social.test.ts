// Real Better Auth client through the network seam; no provider or cloud backend is contacted.
import { afterEach, expect, test, vi } from "vitest"
import { createBetterAuth } from "./auth"

afterEach(() => vi.unstubAllGlobals())

for (const provider of ["apple", "google"] as const) {
	test(`${provider} uses absolute app callbacks and preserves the invite`, async () => {
		let request: Record<string, unknown> | undefined
		vi.stubGlobal("window", { location: { origin: "https://app.example.test" } })
		vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} })
		vi.stubGlobal("fetch", async (_url: unknown, init: RequestInit) => {
			request = JSON.parse(String(init.body))
			return Response.json({ redirect: false, url: "https://provider.example.test" })
		})
		const { port } = createBetterAuth("https://api.example.test")
		expect(await port.signInSocial({ provider, next: "/join?token=fixture-invite" })).toEqual({
			ok: true,
		})
		expect(request).toMatchObject({
			provider,
			callbackURL: "https://app.example.test/sign-in?next=%2Fjoin%3Ftoken%3Dfixture-invite",
			newUserCallbackURL: "https://app.example.test/sign-in?next=%2Fjoin%3Ftoken%3Dfixture-invite",
			errorCallbackURL:
				"https://app.example.test/sign-in?next=%2Fjoin%3Ftoken%3Dfixture-invite&authError=1",
		})
	})
}

test("after Switch account Google asks which one, and still does after a failed try", async () => {
	let request: Record<string, unknown> = {}
	vi.stubGlobal("window", { location: { origin: "https://app.example.test" } })
	vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} })
	vi.stubGlobal("fetch", async (_url: unknown, init: RequestInit) => {
		request = JSON.parse(String(init.body))
		return Response.json({ redirect: false, url: "https://provider.example.test" })
	})
	const { port } = createBetterAuth("https://api.example.test")
	await port.signInSocial({ provider: "google", next: "/device", chooseAccount: true })
	expect(request).toMatchObject({ additionalParams: { prompt: "select_account" } })
	expect(new URL(String(request.errorCallbackURL)).searchParams.get("switchAccount")).toBe("1")

	await port.signInSocial({ provider: "google", next: "/device" })
	expect(request).not.toHaveProperty("additionalParams")
})

test("a social request failure uses the existing connection copy", async () => {
	vi.stubGlobal("window", { location: { origin: "https://app.example.test" } })
	vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} })
	vi.stubGlobal("fetch", async () => {
		throw new Error("offline")
	})
	const { port } = createBetterAuth("https://api.example.test")
	expect(await port.signInSocial({ provider: "google", next: "/library" })).toMatchObject({
		ok: false,
		code: "unreachable",
	})
})
