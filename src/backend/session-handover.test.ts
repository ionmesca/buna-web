import { describe, expect, it, vi } from "vitest"
import {
	handOverStoredSession,
	STORED_COOKIE_KEY,
	STORED_SESSION_KEY,
	storedSessionToken,
} from "./session-handover"

const stored = (value: string, expires = "2999-01-01T00:00:00.000Z") =>
	JSON.stringify({ "__Secure-better-auth.session_token": { value, expires } })

function memory(initial: Record<string, string>) {
	const items = new Map(Object.entries(initial))
	return {
		getItem: (key: string) => items.get(key) ?? null,
		removeItem: (key: string) => void items.delete(key),
		items,
	}
}

describe("storedSessionToken", () => {
	it("reads the session token", () => expect(storedSessionToken(stored("abc.sig"))).toBe("abc.sig"))
	it("skips an expired one", () =>
		expect(storedSessionToken(stored("abc", "2000-01-01T00:00:00.000Z"))).toBeNull())
	it("skips junk", () => {
		expect(storedSessionToken("{")).toBeNull()
		expect(storedSessionToken(null)).toBeNull()
		expect(storedSessionToken(JSON.stringify({ other: { value: "x" } }))).toBeNull()
	})
})

describe("handOverStoredSession", () => {
	it("adopts the stored session and clears it", async () => {
		const storage = memory({ [STORED_COOKIE_KEY]: stored("tok"), [STORED_SESSION_KEY]: "{}" })
		const fetchImpl = vi.fn(async () => new Response("{}", { status: 200 }))
		const result = await handOverStoredSession({ storage, authBaseURL: "/api/auth", fetchImpl })
		expect(result).toBe("adopted")
		expect(fetchImpl).toHaveBeenCalledWith(
			"/api/auth/buna/adopt-session",
			expect.objectContaining({
				headers: expect.objectContaining({ Authorization: "Bearer tok" }),
			}),
		)
		expect(storage.items.size).toBe(0)
	})
	it("forgets a session the server no longer knows", async () => {
		const storage = memory({ [STORED_COOKIE_KEY]: stored("tok") })
		const fetchImpl = vi.fn(async () => new Response("{}", { status: 401 }))
		expect(await handOverStoredSession({ storage, authBaseURL: "", fetchImpl })).toBe("expired")
		expect(storage.items.size).toBe(0)
	})
	it("keeps it for later when the server can't be asked", async () => {
		const storage = memory({ [STORED_COOKIE_KEY]: stored("tok") })
		const fetchImpl = vi.fn(async () => {
			throw new TypeError("offline")
		})
		expect(await handOverStoredSession({ storage, authBaseURL: "", fetchImpl })).toBe("later")
		expect(storage.items.has(STORED_COOKIE_KEY)).toBe(true)
	})
	it("does nothing without a stored session", async () => {
		const fetchImpl = vi.fn()
		expect(await handOverStoredSession({ storage: memory({}), authBaseURL: "", fetchImpl })).toBe(
			"none",
		)
		expect(fetchImpl).not.toHaveBeenCalled()
	})
})
