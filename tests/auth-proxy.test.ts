import { afterEach, describe, expect, it, vi } from "vitest"
import { forwardAuth, upstreamFrom } from "../api/auth.ts"
import vercel from "../vercel.json" with { type: "json" }

describe("which Convex site the app's /api/auth reaches", () => {
	it("takes the site named outright, else the one beside the deployment", () => {
		expect(upstreamFrom({ VITE_CONVEX_SITE_URL: "https://auth.example.test/" })).toBe(
			"https://auth.example.test",
		)
		expect(upstreamFrom({ VITE_CONVEX_URL: "https://example.convex.cloud" })).toBe(
			"https://example.convex.site",
		)
		expect(upstreamFrom({ VITE_CONVEX_URL: "http://127.0.0.1:3210" })).toBe("http://127.0.0.1:3211")
		expect(
			upstreamFrom({
				BUNA_AUTH_UPSTREAM: "https://a.test",
				VITE_CONVEX_SITE_URL: "https://b.test",
			}),
		).toBe("https://a.test")
	})

	it("has none when nothing names one", () => {
		expect(upstreamFrom({})).toBeNull()
		expect(upstreamFrom({ VITE_CONVEX_URL: "https://example.test" })).toBeNull()
		expect(upstreamFrom({ VITE_CONVEX_SITE_URL: "ftp://example.test" })).toBeNull()
	})
})

describe("the way in on Vercel", () => {
	it("builds the app to sign in through its own /api/auth", () => {
		expect(vercel.buildCommand).toMatch(/^VITE_BUNA_AUTH=same-origin /)
	})

	// `(.*)`, not `:path*`: Vercel adds a named part to the query, so the Convex site would see it too.
	it("sends every path under /api/auth to the one function, before the app's own fallback", () => {
		expect(vercel.rewrites[0]).toEqual({ source: "/api/auth/(.*)", destination: "/api/auth" })
	})
})

describe("passing a sign-in request on", () => {
	afterEach(() => vi.unstubAllGlobals())

	function upstreamAnswering(response: Response) {
		const seen: Request[] = []
		vi.stubGlobal(
			"fetch",
			vi.fn(async (input: URL, init: RequestInit) => {
				seen.push(new Request(input, init))
				return response
			}),
		)
		return seen
	}

	it("names this origin, drops any forwarded headers the caller sent, and keeps cookies", async () => {
		const seen = upstreamAnswering(new Response("{}", { status: 200 }))
		await forwardAuth(
			new Request("https://app.example.test/api/auth/get-session?x=1", {
				headers: {
					cookie: "__Secure-better-auth.session_token=abc",
					"x-forwarded-host": "evil.test",
					"x-better-auth-forwarded-host": "evil.test",
				},
			}),
			"https://site.example.test",
		)
		const [sent] = seen
		if (!sent) throw new Error("nothing was sent on")
		expect(sent.url).toBe("https://site.example.test/api/auth/get-session?x=1")
		expect(sent.headers.get("x-better-auth-forwarded-host")).toBe("app.example.test")
		expect(sent.headers.get("x-better-auth-forwarded-proto")).toBe("https")
		expect(sent.headers.get("x-forwarded-host")).toBeNull()
		expect(sent.headers.get("cookie")).toBe("__Secure-better-auth.session_token=abc")
	})

	it("keeps the platform's own request headers here and passes on what sign-in reads", async () => {
		const seen = upstreamAnswering(new Response("{}", { status: 200 }))
		await forwardAuth(
			new Request("https://app.example.test/api/auth/sign-in/social", {
				method: "POST",
				headers: {
					cookie: "__Secure-better-auth.state=s",
					origin: "https://app.example.test",
					"content-type": "application/json",
					"user-agent": "Mozilla/5.0 (Linux; Android 15)",
					"accept-language": "ro-RO",
					"x-vercel-id": "fra1::abc",
					"x-vercel-forwarded-for": "203.0.113.7",
					"x-vercel-ip-country": "RO",
					"x-vercel-deployment-url": "preview.example.test",
					"x-vercel-oidc-token": "token",
				},
				body: "{}",
			}),
			"https://site.example.test",
		)
		const [sent] = seen
		if (!sent) throw new Error("nothing was sent on")
		expect([...sent.headers.keys()].filter((name) => name.startsWith("x-vercel-"))).toEqual([])
		expect(Object.fromEntries(sent.headers)).toMatchObject({
			cookie: "__Secure-better-auth.state=s",
			origin: "https://app.example.test",
			"content-type": "application/json",
			"user-agent": "Mozilla/5.0 (Linux; Android 15)",
			"accept-language": "ro-RO",
			"x-better-auth-forwarded-host": "app.example.test",
		})
	})

	it("passes the body on and every cookie the answer sets back", async () => {
		const headers = new Headers({ "content-type": "application/json", "content-encoding": "gzip" })
		headers.append("set-cookie", "__Secure-better-auth.session_token=t; Path=/; HttpOnly; Secure")
		headers.append("set-cookie", "__Secure-better-auth.session_data=d; Path=/; HttpOnly; Secure")
		const seen = upstreamAnswering(new Response('{"ok":true}', { status: 200, headers }))
		const answer = await forwardAuth(
			new Request("https://app.example.test/api/auth/sign-in/email-otp", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ email: "ana@example.test", otp: "123456" }),
			}),
			"https://site.example.test",
		)
		expect(await seen[0]?.json()).toEqual({ email: "ana@example.test", otp: "123456" })
		expect(answer.headers.getSetCookie()).toHaveLength(2)
		expect(answer.headers.get("content-encoding")).toBeNull()
		expect(answer.headers.get("cache-control")).toBe("no-store")
		expect(await answer.json()).toEqual({ ok: true })
	})

	it("hands a provider redirect back as it is", async () => {
		upstreamAnswering(
			new Response(null, { status: 302, headers: { location: "https://accounts.example.test/o" } }),
		)
		const answer = await forwardAuth(
			new Request("https://app.example.test/api/auth/callback/google?code=c"),
			"https://site.example.test",
		)
		expect(answer.status).toBe(302)
		expect(answer.headers.get("location")).toBe("https://accounts.example.test/o")
	})

	it("says so when the Convex site can't be reached, and touches nothing outside /api/auth", async () => {
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => {
				throw new TypeError("offline")
			}),
		)
		const down = await forwardAuth(
			new Request("https://app.example.test/api/auth/get-session"),
			"https://site.example.test",
		)
		expect(down.status).toBe(502)
		const elsewhere = await forwardAuth(
			new Request("https://app.example.test/api/other"),
			"https://site.example.test",
		)
		expect(elsewhere.status).toBe(404)
	})
})
