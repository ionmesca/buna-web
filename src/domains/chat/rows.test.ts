// The thread: durable rows win, live turns fill the gap, and the session cues read straight off
// the rows (chat-session-boundary.md).
import { describe, expect, test } from "vitest"
import { applyEvent, endTurn, type LiveTurn, startTurn, stopTurn } from "./machine"
import { type ChatRow, type ThreadMessage, type ThreadPage, threadRows } from "./rows"
import { asSaid } from "./timeline"

const NOW = 1_000_000

function msg(
	fields: Partial<ThreadMessage> & Pick<ThreadMessage, "role" | "content">,
): ThreadMessage {
	return {
		appliedActions: [],
		results: [],
		createdAt: 0,
		startsSession: false,
		inModelContext: true,
		sessionId: "s1",
		...fields,
	}
}

function page(
	messages: ThreadMessage[],
	context: Partial<ThreadPage["sessionContext"]> = {},
): ThreadPage {
	return {
		messages,
		sessionContext: {
			currentSessionId: "s1",
			sessionExpiresAt: null,
			replay: { carryoverMessages: 10 },
			...context,
		},
	}
}

const rows = (
	p: ThreadPage | null,
	live: LiveTurn[] = [],
	extra: { undone?: string[]; cutAt?: number; now?: number } = {},
) =>
	threadRows({
		page: p,
		live,
		undone: new Set(extra.undone ?? []),
		undoing: new Set(),
		...(extra.cutAt !== undefined ? { cutAt: extra.cutAt } : {}),
		now: extra.now ?? NOW,
	})

const kinds = (list: ChatRow[]) => list.map((r) => r.kind)

const asked = msg({
	id: "m1",
	role: "user",
	content: "Plan Friday",
	clientTurnId: "ct_1",
	runId: "r1",
	createdAt: 10,
})
const answered = msg({
	id: "m2",
	role: "assistant",
	content: "Friday is lentil curry.",
	runId: "r1",
	createdAt: 11,
	appliedActions: [{ kind: "plan_slot", recipeTitle: "Lentil curry", slotId: "s9" }],
})

function streaming(text: string): LiveTurn {
	let turn = startTurn({ message: "Plan Friday", clientTurnId: "ct_1" }, NOW)
	turn = applyEvent(turn, { type: "turn", runId: "r1", clientTurnId: "ct_1" })
	return applyEvent(turn, { type: "text", id: "t0", delta: text })
}

test("nothing loads into nothing: no rows, so the room shows its empty state", () => {
	expect(rows(null)).toEqual([])
	expect(rows(page([]))).toEqual([])
})

test("a sent message shows at once, then the reply streams beneath it", () => {
	const sent = rows(page([]), [startTurn({ message: "Plan Friday", clientTurnId: "ct_1" }, NOW)])
	expect(sent.map((r) => [r.kind, "pending" in r ? r.pending : undefined])).toEqual([
		["user", true],
		["working", undefined],
	])
	const live = rows(page([]), [streaming("Friday is")])
	expect(live[1]).toMatchObject({
		kind: "reply",
		text: "Friday is",
		streaming: true,
		above: "turn",
	})
})

test("a reply being written shows its words in the reply's own row, and Stop keeps them", () => {
	let turn = startTurn({ message: "Plan Friday", clientTurnId: "ct_1" }, NOW)
	turn = applyEvent(turn, { type: "turn", runId: "r1", clientTurnId: "ct_1" })
	turn = applyEvent(turn, { type: "draft", step: 0, delta: "Friday is lentil" })
	const writing = rows(page([asked]), [turn])[1]
	expect(writing).toMatchObject({ kind: "reply", text: "Friday is lentil", streaming: true })
	const checked = applyEvent(turn, { type: "text", id: "t0", delta: "Friday is lentil curry." })
	expect(rows(page([asked]), [checked])[1]).toMatchObject({
		key: writing?.key,
		text: "Friday is lentil curry.",
	})
	const stopped = rows(page([asked]), [stopTurn(turn)])[1]
	expect(stopped).toMatchObject({ text: "Friday is lentil", interrupted: true, draft: true })
})

test("the durable rows take over from the live turn without showing anything twice", () => {
	const both = rows(page([asked, answered]), [
		endTurn(streaming("Friday is lentil curry."), { status: "finished" }),
	])
	expect(kinds(both)).toEqual(["user", "reply", "changes"])
	// Keys are the live turn's (question by clientTurnId, reply by run): nothing remounts.
	const live = rows(page([asked]), [streaming("Friday is")])
	expect(both[0]).toMatchObject({ key: live[0]?.key, pending: false })
	expect(both[1]).toMatchObject({ key: live[1]?.key, streaming: false })
})

test("while only the question has landed, the live reply sits right under it", () => {
	const housemate = msg({
		id: "m3",
		role: "user",
		content: "And milk",
		clientTurnId: "ct_other",
		createdAt: 12,
		executionState: "queued",
	})
	const list = rows(page([asked, housemate]), [streaming("Friday")])
	expect(list.map((r) => [r.kind, r.key])).toEqual([
		["user", "turn:ct_1"],
		["reply", "run:r1:reply"],
		["user", "turn:ct_other"],
	])
	expect(list.at(-1)).toMatchObject({ queued: true })
})

test("with no live stream, a running question shows the working line and a queued one says so itself", () => {
	const running = msg({ ...asked, executionState: "running" })
	expect(kinds(rows(page([running])))).toEqual(["user", "working"])
	const queued = msg({ ...asked, executionState: "queued" })
	expect(kinds(rows(page([queued])))).toEqual(["user"])
	expect(rows(page([queued]))[0]).toMatchObject({ kind: "user", queued: true })
})

test("a failed question offers to send the words again", () => {
	const failed = msg({ ...asked, executionState: "failed" })
	expect(rows(page([failed]))[1]).toMatchObject({ kind: "failed", retry: "Plan Friday" })
})

test("a refusal before Buna ran keeps the bubble and offers Retry; a failure after it does not", () => {
	const refused = endTurn(
		applyEvent(startTurn({ message: "Plan Friday", clientTurnId: "ct_1" }, NOW), {
			type: "admission-error",
			code: "attachment_expired",
		}),
		{ status: "failed", code: "attachment_expired", message: "x", outcome: "rejected" },
	)
	expect(rows(page([]), [refused]).at(-1)).toMatchObject({ kind: "failed", retry: "Plan Friday" })
	const broke = endTurn(
		applyEvent(streaming("Fri"), { type: "error", message: "The agent hit an error." }),
		{
			status: "failed",
			code: "agent_error",
			message: "x",
			outcome: "unknown",
		},
	)
	const last = rows(page([]), [broke]).at(-1)
	expect(last).toMatchObject({ kind: "failed", message: "The agent hit an error." })
	expect(last && "retry" in last ? last.retry : undefined).toBeUndefined()
})

test("a run undone on this page reads as undone", () => {
	const list = rows(page([asked, answered]), [], { undone: ["r1"] })
	expect(list.at(-1)).toMatchObject({ kind: "changes", undone: true })
})

test("a turn, a second reply and a reply's own cards each stand a different distance apart", () => {
	const again = msg({ ...answered, id: "m5", runId: "r2", createdAt: 40 })
	const list = rows(page([asked, answered, again]))
	expect(list.map((r) => [r.kind, r.above])).toEqual([
		["user", "row"],
		["reply", "turn"],
		["changes", "part"],
		["reply", "row"],
		["changes", "part"],
	])
})

test("New chat hides everything up to the cut", () => {
	const later = msg({ id: "m4", role: "user", content: "Hi again", createdAt: 30 })
	expect(
		rows(page([asked, answered, later]), [], { cutAt: 11 }).map((r) =>
			"text" in r ? r.text : r.kind,
		),
	).toEqual(["Hi again"])
})

describe("skipping the first steps", () => {
	const skip = [
		msg({
			id: "s1",
			role: "user",
			content: "skipped quick setup",
			runId: "onboarding_1",
			createdAt: 1,
		}),
		msg({
			id: "s2",
			role: "assistant",
			content: "I kept it careful.",
			runId: "onboarding_1",
			createdAt: 2,
		}),
	]

	test("leaves no exchange behind that nobody had: the room is empty, and says what Buna can do", () => {
		expect(asSaid(skip)).toEqual([])
	})

	test("what is said after it is all there", () => {
		expect(asSaid([...skip, asked])).toEqual([asked])
	})

	test("what an answer to the first steps wrote stays, and so do the same words when somebody types them", () => {
		const answered = { ...skip[0], content: "cooking for 2" } as ThreadMessage
		expect(asSaid([answered, skip[1] as ThreadMessage])).toHaveLength(2)
		expect(asSaid([{ ...asked, content: "skipped quick setup" }])).toHaveLength(1)
	})
})

describe("session cues", () => {
	const old1 = msg({
		id: "a",
		role: "user",
		content: "Old question",
		sessionId: "s0",
		startsSession: true,
		inModelContext: false,
		createdAt: 1,
	})
	const old2 = msg({
		id: "b",
		role: "assistant",
		content: "Old answer",
		sessionId: "s0",
		inModelContext: false,
		createdAt: 2,
	})
	const new1 = msg({
		id: "c",
		role: "user",
		content: "New question",
		sessionId: "s1",
		startsSession: true,
		createdAt: 3,
	})
	const new2 = msg({
		id: "d",
		role: "assistant",
		content: "New answer",
		sessionId: "s1",
		createdAt: 4,
	})

	test("a divider opens each sitting except the first row, and one marker says where memory starts", () => {
		expect(kinds(rows(page([old1, old2, new1, new2])))).toEqual([
			"user",
			"reply",
			"divider",
			"memory-marker",
			"user",
			"reply",
		])
	})

	test("past the deadline only the carryover is remembered, and the footer says the next message starts over", () => {
		const list = rows(
			page([new1, new2], { sessionExpiresAt: NOW - 1, replay: { carryoverMessages: 1 } }),
		)
		expect(kinds(list)).toEqual(["user", "memory-marker", "reply", "fresh-start"])
	})

	test("the footer leaves once a message the page has not seen sits at the bottom", () => {
		const list = rows(page([new1, new2], { sessionExpiresAt: NOW - 1 }), [
			startTurn({ message: "Hello", clientTurnId: "ct_9" }, NOW),
		])
		expect(kinds(list)).not.toContain("fresh-start")
	})

	test("a live turn never claims to be remembered or forgotten", () => {
		const list = rows(page([], { currentSessionId: null }), [streaming("Hi")])
		expect(kinds(list)).toEqual(["user", "reply"])
	})
})
