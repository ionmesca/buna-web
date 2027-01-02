// A question from Cook: Cook shows what was asked at the step the person stands at, in this sitting,
// without the household's other chat; Chat shows everything and says where each came from.
import { expect, test } from "vitest"
import { type ChatAbout, samePlace } from "./about"
import { applyEvent, endTurn, startTurn } from "./machine"
import { type ThreadMessage, type ThreadPage, threadRows } from "./rows"

const NOW = 10_000_000
const STEP: ChatAbout = { recipeId: "cake", step: 3 }
const SUGAR: ChatAbout = { recipeId: "cake", step: 3, ingredient: 2 }

const exchange = (run: string, asks: string, about?: ThreadMessage["about"], sessionId = "s2") => {
	const shared = {
		results: [],
		startsSession: false,
		inModelContext: true,
		appliedActions: [],
		sessionId,
		runId: run,
	}
	return [
		{ ...shared, role: "user", content: asks, clientTurnId: `ct_${run}`, createdAt: 1, about },
		{ ...shared, role: "assistant", content: `Answer to ${asks}`, createdAt: 2 },
	] satisfies ThreadMessage[]
}
const pageOf = (messages: ThreadMessage[], sessionExpiresAt: number | null = null): ThreadPage => ({
	messages,
	sessionContext: {
		currentSessionId: "s2",
		sessionExpiresAt,
	},
})
const NONE = new Set<string>()
const read = (input: Pick<Parameters<typeof threadRows>[0], "page" | "live" | "at">) =>
	threadRows({ ...input, undone: NONE, undoing: NONE, now: NOW })
const words = (input: Parameters<typeof read>[0]) =>
	read(input).map((row) => ("text" in row ? row.text : row.kind))

const page = pageOf([
	...exchange("r0", "Last week", { ...STEP, title: "Cheesecake" }, "s1"),
	...exchange("r1", "Plan Friday"),
	...exchange("r2", "Done?", { ...STEP, title: "Cheesecake", place: "Filling, step 1" }),
	...exchange("r3", "Less?", { ...SUGAR, step: 5, title: "Cheesecake" }),
	...exchange("r4", "Next step", { ...STEP, step: 4, title: "Cheesecake" }),
])

test("a step shows its own questions and answers, from this sitting", () => {
	expect(words({ page, live: [], at: STEP })).toEqual(["Done?", "Answer to Done?"])
})

test("an ingredient keeps its questions whichever step it is opened from", () => {
	expect(words({ page, live: [], at: SUGAR })).toEqual(["Less?", "Answer to Less?"])
})

test("once the sitting is over, a step starts afresh", () => {
	expect(read({ page: pageOf(page.messages, NOW - 1), live: [], at: STEP })).toEqual([])
})

test("Chat has all of this sitting's, and says under a question what was being cooked", () => {
	const rows = read({ page, live: [] })
	const where = rows.flatMap((row) => (row.kind === "user" ? [row.where] : []))
	expect(where).toEqual([undefined, "Cheesecake, Filling, step 1", "Cheesecake", "Cheesecake"])
})

test("a question on its way shows where it was asked only, and Retry keeps the place", () => {
	const turn = startTurn({ message: "How?", clientTurnId: "ct_9", about: STEP }, NOW)
	const running = applyEvent(turn, { type: "turn", runId: "r9", clientTurnId: "ct_9" })
	expect(words({ page: pageOf([]), live: [running], at: STEP })).toEqual(["How?", "working"])
	expect(read({ page: pageOf([]), live: [running], at: SUGAR })).toEqual([])
	const failed = endTurn(turn, { status: "aborted", sent: false })
	expect(read({ page: pageOf([]), live: [failed], at: STEP }).at(-1)).toMatchObject({
		kind: "failed",
		retry: "How?",
		about: STEP,
	})
})

test("a turn of this page whose sitting was filed stays whole above the next question, until it was read", () => {
	const begun = startTurn({ message: "Done?", clientTurnId: "ct_r0", about: STEP }, NOW - 9)
	const old = endTurn(begun, { status: "finished" })
	const saved = pageOf([
		...exchange("r0", "Done?", STEP, "s1"),
		...exchange("r1", "And now?", STEP),
	])
	const next = ["And now?", "Answer to And now?"]
	const both = ["Done?", "Answer to Done?", ...next]
	expect(words({ page: saved, live: [old], at: STEP })).toEqual(both)
	const read = { ...old, sentAt: NOW - 3_600_000 }
	expect(words({ page: saved, live: [read], at: STEP })).toEqual(next)
})

test("an answer stays on a backend that keeps no places, and while it streams over a sitting's end", () => {
	const turn = startTurn({ message: "Done?", clientTurnId: "ct_r0", about: STEP }, NOW - 9)
	const unplaced = pageOf(exchange("r0", "Done?"))
	expect(words({ page: unplaced, live: [turn], at: STEP })[0]).toBe("Done?")
	const over = pageOf(exchange("r0", "Done?", STEP, "s1"), NOW - 1)
	expect(words({ page: over, live: [turn], at: STEP })[0]).toBe("Done?")
})

test("the same words are the same request only from the same place", () => {
	expect(samePlace(undefined, undefined)).toBe(true)
	expect(samePlace(STEP, { ...STEP, servings: 8 })).toBe(true)
	expect(samePlace(STEP, { ...STEP, step: 4 })).toBe(false)
	expect(samePlace(SUGAR, { ...SUGAR, step: 4 })).toBe(false)
	expect(samePlace(STEP, undefined)).toBe(false)
	expect(samePlace(undefined, STEP)).toBe(false)
})
