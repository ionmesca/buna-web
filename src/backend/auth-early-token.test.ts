// The early Convex token (auth-early-token.ts): asked for at once, used once while fresh, and never
// in place of a real answer when it came back empty.
import { expect, test } from "vitest"
import { EARLY_TOKEN_MS, withEarlyToken } from "./auth-early-token"

function tokenServer(answers: Array<string | null>) {
	const asked: number[] = []
	const client = {
		other: "kept",
		convex: {
			token: async () => {
				asked.push(asked.length)
				return { data: { token: answers[asked.length - 1] ?? null } }
			},
		},
	}
	return { client, asked }
}

test("the token is asked for before anyone needs it, and the first need takes that answer", async () => {
	const { client, asked } = tokenServer(["jwt-1", "jwt-2"])
	const early = withEarlyToken(client)
	expect(asked).toHaveLength(1)
	expect(early.other).toBe("kept")
	expect((await early.convex.token()).data?.token).toBe("jwt-1")
	expect(asked).toHaveLength(1)
	// Later asks (a refresh) go to the server.
	expect((await early.convex.token()).data?.token).toBe("jwt-2")
	expect(asked).toHaveLength(2)
})

test("an early answer without a token is never used in place of a real ask", async () => {
	const { client, asked } = tokenServer([null, "jwt-after-sign-in"])
	const early = withEarlyToken(client)
	expect((await early.convex.token()).data?.token).toBe("jwt-after-sign-in")
	expect(asked).toHaveLength(2)
})

test("a stale early answer is dropped", async () => {
	let clock = 0
	const { client } = tokenServer(["jwt-old", "jwt-new"])
	const early = withEarlyToken(client, () => clock)
	clock = EARLY_TOKEN_MS + 1
	expect((await early.convex.token()).data?.token).toBe("jwt-new")
})
