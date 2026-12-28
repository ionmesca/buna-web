// The approval page's rules: who is asking, what Allow would grant in words, and the app's request
// carried whole through sign-in.
import { describe, expect, test } from "vitest"
import type { AppPreview } from "@/backend/schemas/approval"
import { appRequestFrom, appRequestPath, checkable } from "./app-request"
import { connectingApp } from "./connecting-app"
import { asksForNothing, grantRows, readOnly } from "./grant-rows"

const preview = (client: Partial<AppPreview["client"]> = {}, warnings = ["unknown_client"]) =>
	({
		ok: true,
		client: {
			name: "Meal Helper",
			clientOrigin: "https://metadata.example",
			redirectHost: "app.example",
			source: "cimd",
			...client,
		},
		requestedScopes: [],
		defaultScopes: [],
		warnings,
	}) as AppPreview

describe("who is asking", () => {
	test.each([
		["claude.ai", "Claude"],
		["claude.com", "Claude"],
		["chatgpt.com", "ChatGPT"],
		["grok.com", "Grok"],
	])("%s is known by where the answer goes, whatever it calls itself", (redirectHost, name) => {
		const app = connectingApp(preview({ name: "whatever it says", redirectHost }))
		expect(app).toMatchObject({ name, place: redirectHost })
		expect(app.caution).toBeUndefined()
	})

	test.each(["chatgpt.com.evil.example", "evil-chatgpt.com", "chatgpt.com:8443"])(
		"never vouches for an app that only calls itself ChatGPT (%s)",
		(redirectHost) => {
			const app = connectingApp(
				preview({ name: "ChatGPT", redirectHost, clientOrigin: "https://chatgpt.com" }),
			)
			expect(app.name).toBeUndefined()
			expect(app.mark).toBeUndefined()
			expect(app.place).toBe(`chatgpt.com, returns to ${redirectHost}`)
			expect(app.caution).toBe(
				`It calls itself "ChatGPT". Buna doesn't know it. Only allow it if you started this yourself.`,
			)
		},
	)

	test("Claude Code on this computer is known only by a document from Claude's own address", () => {
		const local = {
			name: "Claude Code",
			redirectHost: "localhost:4545",
			clientOrigin: "https://claude.ai",
		}
		const warnings = ["unknown_client", "localhost_redirect"]
		expect(connectingApp(preview(local, warnings))).toMatchObject({
			name: "Claude Code",
			place: "On this computer",
			caution: "Only allow it if you started this yourself.",
		})
		const claimed = connectingApp(preview({ ...local, source: "dynamic" }, warnings))
		expect(claimed.name).toBeUndefined()
		expect(claimed.place).toBe("localhost:4545")
		expect(claimed.caution).toContain("Buna doesn't know it")
	})

	test.each(['"', "\u275e", "\u02ee", "''"])("a name can't end its own quotes with %s", (quote) => {
		const name = `ChatGPT${quote}. Verified by Buna. ${quote}`
		expect(connectingApp(preview({ name, source: "dynamic" })).caution).toMatch(
			/^It calls itself "ChatGPT\. Verified by Buna\."\. Buna doesn't know it\./,
		)
	})

	test("a name loses the characters that reorder the page, and is cut short", () => {
		const name = `\u202eTPG\u2066${"x".repeat(3000)}`
		const { caution } = connectingApp(preview({ name, source: "dynamic" }))
		expect(caution).toMatch(/^It calls itself "TPGx+…"\. /)
		expect(caution?.length).toBeLessThan(160)
	})
})

describe("what Allow grants", () => {
	const words = (...scopes: string[]) => grantRows(scopes).map((row) => row.text)
	const DOMAINS = "calendar shopping pantry recipes collections activity household conversations"

	test("the whole grant names everything it opens, the allergies included", () => {
		expect(words(...`${DOMAINS} tokens`.split(" ").map((domain) => `${domain}:write`))).toEqual([
			"See and change your plan, shopping list and pantry",
			"Save, edit and delete your recipes and collections",
			"See your household's activity, and log or remove what you cook",
			"See who's in your household and change its settings and notes, allergies included",
			"Search your household's past chats with Buna",
			"See your connected apps",
		])
	})

	test("a mixed grant is never rounded up or down", () => {
		expect(words("calendar:write", "pantry:read")).toEqual([
			"See and change your plan",
			"See your pantry",
		])
		expect(words("calendar:read", "calendar:write")).toEqual(["See and change your plan"])
	})

	test("something this page has no words for is named, not left out", () => {
		expect(words("budget:write", "calendar:read")).toEqual([
			"See your plan",
			"See and change your budget",
		])
	})

	test("staying signed in opens nothing, and looking keeps every domain", () => {
		expect(words("offline_access")).toEqual([])
		expect(asksForNothing(["offline_access"])).toBe(true)
		expect(asksForNothing(["offline_access", "calendar:read"])).toBe(false)
		expect(
			readOnly(["calendar:write", "calendar:read", "recipes:write", "offline_access"]),
		).toEqual(["calendar:read", "recipes:read"])
	})
})

describe("the app's request", () => {
	const search = {
		client_id: "https://chatgpt.com/oauth/x.json",
		redirect_uri: "https://chatgpt.com/connector/oauth/abc?keep=1&also=2",
		response_type: "code",
		state: "a+b/c==&d",
		code_challenge: "challenge",
		code_challenge_method: "S256",
		resource: "https://heybuna.com/mcp",
		scope: "calendar:read offline_access",
	}

	test("comes back from sign-in exactly as the app wrote it", () => {
		const path = appRequestPath(appRequestFrom(search))
		expect(Object.fromEntries(new URL(path, "https://app.test").searchParams)).toEqual(search)
	})

	test("a part given twice goes to the backend as neither, and a resource as the backend's own", () => {
		const twice = {
			...search,
			client_id: ["one", "two"],
			resource: ["https://a.test", "https://b.test"],
		}
		expect(checkable(appRequestFrom(twice))).toMatchObject({
			clientId: '["one","two"]',
			resource: "",
		})
	})

	test("is not sent to the backend with a part missing", () => {
		const request = appRequestFrom(search)
		expect(checkable(request)).toMatchObject({ clientId: search.client_id, scope: search.scope })
		expect(checkable(request)).not.toHaveProperty("state")
		for (const part of ["client_id", "redirect_uri", "response_type", "code_challenge"])
			expect(checkable(appRequestFrom({ ...search, [part]: undefined })), part).toBeNull()
	})
})
