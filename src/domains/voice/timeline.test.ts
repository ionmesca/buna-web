// The Live transcript buffer and the chat-to-voice relay are pure; these pin their rules
// (ported from the native LiveTimelineTests).
import { describe, expect, test } from "vitest"
import {
	createFeedRelay,
	createTimeline,
	FEED_MAX_CHARS,
	joinTranscript,
	TIMELINE_CAPS,
} from "./timeline"

const user = (text: string, startMs: number, endMs: number) =>
	({ speaker: "user", text, startMs, endMs }) as const
const voice = (text: string, startMs: number, endMs: number) =>
	({ speaker: "assistant", text, startMs, endMs }) as const

describe("join follows the server rule", () => {
	test.each([
		["spacing as delivered", [user("Add", 0, 200), user(" milk", 200, 400)], "Add milk"],
		["word split across deltas", [user("Hel", 0, 100), user("lo", 100, 200)], "Hello"],
		["pause adds a space", [user("Add", 0, 200), user("milk", 900, 1100)], "Add milk"],
		["punctuation never gets a space", [user("Milk", 0, 200), user(".", 900, 950)], "Milk."],
		["whitespace collapses", [user("  add   ", 0, 200), user(" milk ", 200, 400)], "add milk"],
	])("%s", (_name, deltas, joined) => {
		expect(joinTranscript(deltas)).toBe(joined)
	})
})

test("pending is ordered and consume never moves backwards", () => {
	const timeline = createTimeline()
	timeline.append(user(" milk", 300, 500))
	timeline.append(user("Add", 0, 300))
	timeline.append(user("", 600, 700))
	expect(timeline.pending().map((d) => d.text)).toEqual(["Add", " milk"])

	timeline.consume(300)
	expect(timeline.pending().map((d) => d.text)).toEqual([" milk"])
	timeline.consume(100)
	expect(timeline.consumedThroughMs).toBe(300)
	// A late delta that ends inside the consumed range is dropped on arrival.
	timeline.append(user("late", 200, 250))
	expect(timeline.pending().map((d) => d.text)).toEqual([" milk"])
})

test("pending stays inside the wire caps, newest speech first to survive", () => {
	const timeline = createTimeline()
	for (let i = 0; i < 450; i++) timeline.append(user("w", i * 10, i * 10 + 5))
	const pending = timeline.pending()
	expect(pending).toHaveLength(TIMELINE_CAPS.items)
	expect(pending.at(-1)?.startMs).toBe(4490)

	const long = createTimeline()
	long.append(user("a".repeat(7000), 0, 100))
	long.append(user("b".repeat(7000), 100, 200))
	expect(long.pending().map((d) => d.startMs)).toEqual([100])
})

describe("the draft is what the person said since the voice spoke", () => {
	test.each([
		["nothing heard", [], "", false],
		["user only", [user("Add", 0, 200), user(" milk", 200, 400)], "Add milk", true],
		["the voice answered", [user("Hi", 0, 200), voice("Hello", 500, 700)], "", true],
		[
			"spoke again after the voice",
			[user("Hi", 0, 200), voice("Hello", 500, 700), user("Thursday", 900, 1200)],
			"Thursday",
			true,
		],
		["voice only", [voice("Ready", 0, 200)], "", false],
	] as const)("%s", (_name, deltas, draft, pendingUser) => {
		const timeline = createTimeline()
		for (const delta of deltas) timeline.append(delta)
		expect(timeline.userDraft()).toBe(draft)
		expect(timeline.hasPendingUserSpeech()).toBe(pendingUser)
	})
})

test("the draft after a claim keeps only words that end past it", () => {
	const timeline = createTimeline()
	timeline.append(user("Add milk", 0, 400))
	timeline.append(user(" and eggs", 600, 900))
	expect(timeline.userDraft(400)).toBe("and eggs")
	expect(timeline.userDraft(900)).toBe("")
	expect(timeline.userDraft(Number.NEGATIVE_INFINITY)).toBe(timeline.userDraft())
})

test("the reply reveals by audio time and survives a submit", () => {
	const timeline = createTimeline()
	timeline.append(voice("Milk", 1000, 1200))
	timeline.append(voice(" is on", 1400, 1600))
	timeline.append(voice(" your list.", 1800, 2000))
	expect(timeline.replyIsOpen).toBe(true)
	expect(timeline.replyStartMs()).toBe(1000)
	expect(timeline.replyText(999)).toBe("")
	expect(timeline.replyText(1500)).toBe("Milk is on")
	expect(timeline.replyText(9000)).toBe("Milk is on your list.")

	// The server consumed the speech; the reply being read back is untouched.
	timeline.consume(2000)
	expect(timeline.pending()).toEqual([])
	expect(timeline.replyText()).toBe("Milk is on your list.")

	// The next reply starts clean.
	timeline.endReply()
	timeline.append(voice("Done.", 5000, 5200))
	expect(timeline.replyText()).toBe("Done.")
})

test("the feed relay sends each key once and coalesces one window", () => {
	const relay = createFeedRelay()
	const opened = relay.accept([
		{ key: "a", text: "Ana added eggs to Shopping." },
		{ key: "b", text: "Friday is now pasta." },
	])
	expect(opened).toBe(true)
	// The query re-runs with the same lines plus one: only the new one is queued.
	const reopened = relay.accept([
		{ key: "a", text: "Ana added eggs to Shopping." },
		{ key: "c", text: "Milk was removed." },
	])
	expect(reopened).toBe(false)
	expect(relay.drain()).toBe("Ana added eggs to Shopping.\nFriday is now pasta.\nMilk was removed.")
	expect(relay.drain()).toBeNull()
	expect(relay.accept([{ key: "b", text: "Friday is now pasta." }])).toBe(false)
	expect(relay.hasPending()).toBe(false)
})

test("the feed relay keeps the newest lines within the cap", () => {
	const relay = createFeedRelay()
	relay.accept([
		{ key: "old", text: "o".repeat(1000) },
		{ key: "new", text: "n".repeat(1000) },
	])
	expect(relay.drain()).toBe("n".repeat(1000))

	relay.accept([{ key: "huge", text: "h".repeat(2000) }])
	expect(relay.drain()).toHaveLength(FEED_MAX_CHARS)
})
