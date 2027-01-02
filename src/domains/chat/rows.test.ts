// The thread: durable rows win, live turns fill the gap, and an earlier sitting is not in it.
import { describe, expect, test } from "vitest"
import { applyEvent, endTurn, type LiveTurn, startTurn, stopTurn } from "./machine"
import { type ChatRow, type ThreadMessage, type ThreadPage, threadRows } from "./rows"
import { askedFirst } from "./sitting"
import { asSaid } from "./timeline"

const NOW = 1_000_000

function msg(
	fields: Partial<ThreadMessage> & Pick<ThreadMessage, "role" | "content">,
): ThreadMessage {
	return {
		appliedActions: [],
		results: [],
		createdAt: 0,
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

test("a run is undone once every receipt the backend knows of is", () => {
	const told = (...undone: (boolean | undefined)[]) => {
		const appliedActions = undone.map((u) => ({
			kind: "plan_slot",
			...(u === undefined ? {} : { undone: u }),
		}))
		return rows(page([asked, { ...answered, appliedActions }])).at(-1)
	}
	expect(told(true, undefined)).toMatchObject({ undone: true })
	expect(told(true, false)).toMatchObject({ undone: false })
	expect(told(undefined, undefined)).toMatchObject({ undone: false })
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

test("New chat while Buna answers keeps the question over its answer", () => {
	const done = endTurn(streaming("Friday is lentil curry."), { status: "finished" })
	const now = done.sentAt + 60_000
	const filed = [asked, answered].map((m) => ({ ...m, sessionId: "s0" }))
	const left = page(filed, { currentSessionId: null })
	expect(kinds(rows(left, [done], { cutAt: 10, now }))).toEqual(["user", "reply", "changes"])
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

describe("one sitting at a time", () => {
	const HOUR = 3_600_000
	const was = msg({ id: "a", role: "user", content: "Old question", sessionId: "s0", createdAt: 1 })
	const old = msg({
		id: "b",
		role: "assistant",
		content: "Old answer",
		sessionId: "s0",
		createdAt: 2,
	})
	const talk = [was, old, asked, answered]

	test("what was said in an earlier one is in History, not here", () => {
		expect(kinds(rows(page(talk)))).toEqual(["user", "reply", "changes"])
	})

	test("one that ended by itself is gone, and what is sent next stands alone", () => {
		const over = page(talk, { sessionExpiresAt: HOUR })
		expect(rows(over, [], { now: HOUR - 1 })).toHaveLength(3)
		expect(rows(over, [], { now: HOUR })).toEqual([])
		const next = startTurn({ message: "Hello", clientTurnId: "ct_9" }, HOUR)
		expect(kinds(rows(over, [next], { now: HOUR }))).toEqual(["user", "working"])
	})

	test("midnight does not take it from somebody who is still reading", () => {
		const midnight = 24 * HOUR
		const late = { ...answered, createdAt: midnight - 60_000 }
		const over = page([asked, late], { sessionExpiresAt: midnight })
		expect(rows(over, [], { now: midnight })).toHaveLength(3)
		expect(rows(over, [], { now: midnight + HOUR })).toEqual([])
	})

	test("an answer whose sitting was filed while it was written stays to be read, then goes", () => {
		const filed = [asked, answered].map((m) => ({ ...m, sessionId: "s0" }))
		const running = streaming("Friday is")
		const done = endTurn(running, { status: "finished" })
		const soon = { now: done.sentAt + 60_000 }
		for (const context of [{}, { currentSessionId: null }]) {
			expect(kinds(rows(page(filed.slice(0, 1), context), [running], soon))).toEqual([
				"user",
				"reply",
			])
			expect(kinds(rows(page(filed, context), [done], soon))).toEqual(["user", "reply", "changes"])
			expect(rows(page(filed, context), [done], { now: done.sentAt + HOUR })).toEqual([])
		}
		const failed = endTurn(running, {
			status: "failed",
			code: "x",
			message: "It broke.",
			outcome: "rejected",
		})
		expect(kinds(rows(page(filed.slice(0, 1)), [failed], soon))).toContain("failed")
	})

	test("a page left open overnight keeps nothing of yesterday", () => {
		const done = endTurn(streaming("Friday is lentil curry."), { status: "finished" })
		const over = page([asked, answered], { sessionExpiresAt: HOUR })
		expect(rows(over, [done], { now: done.sentAt + 9 * HOUR })).toEqual([])
	})

	test("words that never went out stay with Retry, for History does not have them", () => {
		const unsent = endTurn(startTurn({ message: "Hello", clientTurnId: "ct_9" }, HOUR), {
			status: "failed",
			code: "x",
			message: "Not sent.",
			outcome: "rejected",
		})
		const over = page(talk, { sessionExpiresAt: HOUR })
		expect(kinds(rows(over, [unsent], { now: 9 * HOUR }))).toEqual(["user", "failed"])
	})

	test("after New chat there is none, and a backend that keeps no sittings has one long one", () => {
		expect(rows(page(talk, { currentSessionId: null }))).toEqual([])
		const older = { ...asked, sessionId: null }
		expect(rows(page([older, was], { currentSessionId: null }))).toEqual([])
		const loose = [asked, answered].map((m) => ({ ...m, sessionId: null }))
		expect(rows(page(loose, { currentSessionId: null }))).toHaveLength(3)
	})

	test("one read from History is all there", () => {
		const all = threadRows({
			page: page([was, old], { currentSessionId: null }),
			live: [],
			undone: new Set(),
			undoing: new Set(),
			now: 0,
			past: true,
		})
		expect(kinds(all)).toEqual(["user", "reply"])
	})
})

test("a talk is known by what was asked first, as long as its beginning is among the messages", () => {
	const ask = (content: string, fields: Partial<ThreadMessage>) =>
		msg({ role: "user", content, ...fields })
	const known = askedFirst([
		ask("The end of an old one", { sessionId: "s0" }),
		ask("Plan Friday", { startsSession: true }),
		msg({ role: "assistant", content: "Done." }),
		ask("And Saturday", {}),
		msg({ role: "assistant", content: "Good morning.", sessionId: "s2", startsSession: true }),
		ask("Hello", { sessionId: "s2" }),
		ask("vegan, cooking for 2", { sessionId: "s3", startsSession: true, runId: "onboarding_1" }),
	])
	expect([...known]).toEqual([
		["s1", "Plan Friday"],
		["s2", "Hello"],
	])
})
