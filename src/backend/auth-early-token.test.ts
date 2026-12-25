// The early Convex token (auth-early-token.ts): asked for at once, used once while fresh, and never
// in place of a real answer when it came back empty.
import { expect, test, vi } from "vitest"
import { EARLY_GRACE_MS, EARLY_TOKEN_MS, tokenSessionId, withEarlyToken } from "./auth-early-token"

// A Convex token as the convex plugin mints it: the session id rides in the payload.
const jwt = (name: string, sessionId = "session-a") =>
	`h.${btoa(JSON.stringify({ sessionId, name })).replace(/=+$/, "")}.s`
const holding = (id: string | undefined) => ({ sessionId: () => id })

/** A token route that hands out `answers` in turn; `answered()` is what it has handed out so far. */
function tokenServer(answers: Array<string | null>) {
	const out: Array<string | null> = []
	const client = {
		other: "kept",
		convex: {
			token: async () => {
				const token = answers[out.length] ?? null
				out.push(token)
				return { data: { token } }
			},
		},
	}
	return { client, answered: () => [...out] }
}

test("the token is asked for before anyone needs it, and the first need takes that answer", async () => {
	const { client, answered } = tokenServer([jwt("1"), jwt("2")])
	const early = withEarlyToken(client, holding("session-a"))
	expect(answered()).toEqual([jwt("1")])
	expect(early.other).toBe("kept")
	expect((await early.convex.token()).data?.token).toBe(jwt("1"))
	// Later asks (a refresh) go to the server.
	expect((await early.convex.token()).data?.token).toBe(jwt("2"))
})

test("an early answer without a token is never used in place of a real ask", async () => {
	const { client } = tokenServer([null, jwt("after-sign-in")])
	const early = withEarlyToken(client, holding("session-a"))
	expect((await early.convex.token()).data?.token).toBe(jwt("after-sign-in"))
})

test("a stale early answer is dropped", async () => {
	let clock = 0
	const { client } = tokenServer([jwt("old"), jwt("new")])
	const early = withEarlyToken(client, { ...holding("session-a"), now: () => clock })
	clock = EARLY_TOKEN_MS + 1
	expect((await early.convex.token()).data?.token).toBe(jwt("new"))
})

test("an early token minted for another session is never used: the session asks again", async () => {
	const { client } = tokenServer([jwt("theirs", "session-a"), jwt("mine", "session-b")])
	const early = withEarlyToken(client, holding("session-b"))
	expect((await early.convex.token()).data?.token).toBe(jwt("mine", "session-b"))
})

test("with no session read yet, the early token waits for a real ask", async () => {
	const { client } = tokenServer([jwt("1"), jwt("2")])
	const early = withEarlyToken(client, holding(undefined))
	expect((await early.convex.token()).data?.token).toBe(jwt("2"))
})

test("an early answer that lands after the provider asks, within the grace, is used", async () => {
	vi.useFakeTimers()
	try {
		let land: (token: string) => void = () => {}
		const late = new Promise<string>((resolve) => {
			land = resolve
		})
		const answers = [late, Promise.resolve(jwt("fresh"))]
		const client = { convex: { token: async () => ({ data: { token: await answers.shift() } }) } }
		const early = withEarlyToken(client, holding("session-a"))
		const asked = early.convex.token()
		await vi.advanceTimersByTimeAsync(EARLY_GRACE_MS - 1)
		land(jwt("early"))
		expect((await asked).data?.token).toBe(jwt("early"))
	} finally {
		vi.useRealTimers()
	}
})

test("past the grace a fresh ask goes out, and the first answer of the two wins", async () => {
	vi.useFakeTimers()
	try {
		const held: Array<(token: string) => void> = []
		const client = {
			convex: {
				token: async () => ({
					data: { token: await new Promise<string>((resolve) => held.push(resolve)) },
				}),
			},
		}
		// A stalled early ask: the fresh one answers.
		const stalled = withEarlyToken(client, holding("session-a"))
		const first = stalled.convex.token()
		await vi.advanceTimersByTimeAsync(EARLY_GRACE_MS)
		held[1]?.(jwt("fresh"))
		expect((await first).data?.token).toBe(jwt("fresh"))
		// A slow early ask that lands before the fresh one is not wasted.
		const slow = withEarlyToken(client, holding("session-a"))
		const second = slow.convex.token()
		await vi.advanceTimersByTimeAsync(EARLY_GRACE_MS)
		held[2]?.(jwt("slow-early"))
		expect((await second).data?.token).toBe(jwt("slow-early"))
		// A slow early answer that is empty or for another session never wins: the fresh one does.
		for (const unusable of [null, jwt("theirs", "session-b")]) {
			const odd = withEarlyToken(client, holding("session-a"))
			const asked = odd.convex.token()
			await vi.advanceTimersByTimeAsync(EARLY_GRACE_MS)
			const [earlyAnswer, freshAnswer] = held.slice(-2)
			earlyAnswer?.(unusable as string)
			await vi.advanceTimersByTimeAsync(0)
			freshAnswer?.(jwt("fresh-after"))
			expect((await asked).data?.token).toBe(jwt("fresh-after"))
		}
	} finally {
		vi.useRealTimers()
	}
})

test("a token's session is read from its payload, and nonsense reads as none", () => {
	expect(tokenSessionId(jwt("x", "session-z"))).toBe("session-z")
	// JWTs are base64url: "-" and "_" where base64 has "+" and "/".
	const urlSafe = btoa(JSON.stringify({ sessionId: "s~~~" }))
		.replace(/\+/g, "-")
		.replace(/\//g, "_")
	expect(urlSafe).toMatch(/[-_]/)
	expect(tokenSessionId(`h.${urlSafe.replace(/=+$/, "")}.s`)).toBe("s~~~")
	expect(tokenSessionId("not-a-jwt")).toBeUndefined()
	expect(tokenSessionId("a.%%%.c")).toBeUndefined()
})
