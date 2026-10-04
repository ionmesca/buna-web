// Fake Chat functions (S8 owns agent/chat:*, agent/sessions:*, agent/proactive:* in the fake,
// docs/owners.md): the thread with its session attribution, the status gate, History and nudges.
// Accepting a recommendation writes a plan slot under its own run (so undo_run reverses it) and
// records the receipt on the reply the way the backend does; it is exported, not registered. `fake/chat:recordTurn` stands in for the backend's chat worker, which
// writes the user row at admission and the reply at the end of the stream; tests and the demo
// call it through `recordChatTurn` after a scripted turn plays.
import { makeFunctionReference } from "convex/server"
import type { FakeDoc } from "../db"
import { fakeDomainError } from "../domain-error"
import type { FakeContext, FakeHandlers } from "../live-queries"
import { recordChange } from "./change-log"

const MESSAGES = "agentChatMessages"
const SESSIONS = "agentSessions"

type Raw = Record<string, unknown>

const byTime = (a: FakeDoc, b: FakeDoc) => Number(a.createdAt) - Number(b.createdAt)
const openSession = (ctx: FakeContext) =>
	ctx.db
		.all(SESSIONS)
		.filter((s) => s.filedAt === undefined)
		.at(-1)

function ensureSession(ctx: FakeContext, at: number): string {
	const open = openSession(ctx)
	if (open) {
		ctx.db.patch(open._id, { lastMessageAt: at })
		return open._id
	}
	return ctx.db.insert(SESSIONS, { startedAt: at, lastMessageAt: at })
}

function messageOut(row: FakeDoc, first: ReadonlySet<string>, current: string | null) {
	const { _id, _creationTime, ...fields } = row
	return {
		...fields,
		id: _id,
		appliedActions: row.appliedActions ?? [],
		results: row.results ?? [],
		sessionId: row.sessionId ?? null,
		startsSession: first.has(_id),
		inModelContext: current !== null && row.sessionId === current,
	}
}

function listMessages(ctx: FakeContext, args: { limit?: number }) {
	const all = ctx.db.all(MESSAGES).sort(byTime)
	const limit = Math.max(1, Math.min(args.limit ?? 100, 100))
	const rows = all.slice(-limit)
	const first = new Set<string>()
	const seen = new Set<unknown>()
	for (const row of all)
		if (row.sessionId && !seen.has(row.sessionId)) {
			seen.add(row.sessionId)
			first.add(row._id)
		}
	const open = openSession(ctx)
	const current = open?._id ?? null
	return {
		messages: rows.map((row) => messageOut(row, first, current)),
		sessionContext: {
			currentSessionId: current,
			carryoverSessionId: null,
			sessionExpiresAt: typeof open?.expiresAt === "number" ? open.expiresAt : null,
			replay: { sessionMessages: 60, carryoverMessages: 10 },
		},
	}
}

function sessionSummary(ctx: FakeContext, session: FakeDoc) {
	const messages = ctx.db.all(MESSAGES).filter((m) => m.sessionId === session._id)
	const deeds = messages.flatMap((m) => (Array.isArray(m.appliedActions) ? m.appliedActions : []))
	return {
		id: session._id,
		title:
			deeds.length > 0
				? `Made ${deeds.length} change${deeds.length === 1 ? "" : "s"}`
				: "Just talk",
		startedAt: session.startedAt,
		lastMessageAt: session.lastMessageAt,
		filedAt: session.filedAt ?? null,
		open: session.filedAt === undefined,
		messageCount: messages.length,
		messages: messages.sort(byTime),
	}
}

/** A turn as the backend's chat worker would persist it. */
export type FakeTurn = {
	message: string
	clientTurnId: string
	runId: string
	reply?: string
	reasoning?: string
	appliedActions?: Raw[]
	results?: Raw[]
}

function recordTurn(ctx: FakeContext, turn: FakeTurn) {
	const at = ctx.now()
	const sessionId = ensureSession(ctx, at)
	const { message, clientTurnId, runId } = turn
	if (!ctx.db.all(MESSAGES).some((m) => m.clientTurnId === clientTurnId))
		ctx.db.insert(MESSAGES, {
			role: "user",
			content: message,
			clientTurnId,
			runId,
			executionState: "settled",
			createdAt: at,
			sessionId,
		})
	if (turn.reply === undefined) return null
	for (const action of turn.appliedActions ?? []) {
		const slotId = ctx.db.insert("mealSlots", { title: action.recipeTitle, date: action.date })
		recordChange(ctx, typeof action.runId === "string" ? action.runId : runId, slotId, {
			deletedAt: at,
		})
	}
	ctx.db.insert(MESSAGES, {
		role: "assistant",
		content: turn.reply,
		reasoning: turn.reasoning,
		appliedActions: turn.appliedActions ?? [],
		results: turn.results ?? [],
		runId,
		createdAt: at + 1,
		sessionId,
	})
	return null
}

let acceptCounter = 0

function acceptRecommendation(
	ctx: FakeContext,
	args: { recommendationId: string; date?: string; mealType?: string },
) {
	const reply = ctx.db
		.all(MESSAGES)
		.find(
			(m) =>
				Array.isArray(m.results) &&
				(m.results as Raw[]).some((r) => r.id === args.recommendationId),
		)
	const card = (reply?.results as Raw[] | undefined)?.find((r) => r.id === args.recommendationId)
	if (!reply || !card) throw fakeDomainError("recommendation_not_found", "That suggestion is gone.")
	acceptCounter += 1
	const runId = `accept_${acceptCounter}`
	const at = ctx.now()
	const date = args.date ?? (card.date as string | undefined)
	const mealType = args.mealType ?? (card.mealType as string | undefined) ?? "dinner"
	const slotId = ctx.db.insert("mealSlots", {
		title: card.title,
		date,
		mealType,
		status: "accepted",
	})
	recordChange(ctx, runId, slotId, { deletedAt: at })
	const receipt = {
		kind: "plan_slot",
		operation: "add",
		date,
		mealType,
		recipeTitle: card.title,
		status: "accepted",
		slotId,
		runId,
	}
	const results = (reply.results as Raw[]).map((r) =>
		r.id === args.recommendationId
			? { ...r, state: "accepted", allowedActions: [], actions: [] }
			: r,
	)
	ctx.db.patch(reply._id, {
		results,
		appliedActions: [...((reply.appliedActions as Raw[]) ?? []), receipt],
	})
	return { runId, applied: [receipt] }
}

export const chatHandlers: FakeHandlers = {
	"agent/chat:listMessages": listMessages,
	"agent/chat:getChatStatus": (ctx: FakeContext) => {
		const status = ctx.db.all("chatStatus").at(-1)
		return status
			? { enabled: status.enabled, entitlement: status.entitlement ?? null }
			: { enabled: true, entitlement: { allowed: true } }
	},
	"agent/sessions:fileSession": (ctx: FakeContext) => {
		const open = openSession(ctx)
		if (!open) return { filedSessionId: null }
		ctx.db.patch(open._id, { filedAt: ctx.now() })
		return { filedSessionId: open._id }
	},
	"agent/sessions:listSessions": (ctx: FakeContext) =>
		ctx.db
			.all(SESSIONS)
			.reverse()
			.map((s) => {
				const { messages: _messages, ...summary } = sessionSummary(ctx, s)
				return summary
			}),
	"agent/sessions:getSession": (ctx: FakeContext, args: { sessionId: string }) => {
		const session = ctx.db.get(args.sessionId)
		return session ? sessionSummary(ctx, session) : null
	},
	"agent/proactive:proactiveSignals": (ctx: FakeContext) => ({
		signals: ctx.db.all("proactiveSignals").map(({ _id, _creationTime, ...signal }) => signal),
	}),
	"fake/chat:recordTurn": recordTurn,
}

/**
 * `agent/proposals:acceptRecommendation`, which no package owns in the fake (docs/owners.md), so it
 * is not registered globally: Chat's tests and stories pass it in (`chatBackendHandlers`).
 */
export const proposalFakes: FakeHandlers = {
	"agent/proposals:acceptRecommendation": acceptRecommendation,
}

const recordTurnRef = makeFunctionReference<"mutation", FakeTurn, null>("fake/chat:recordTurn")

/** Persists a turn through the fake client, so every live query sees it (the fake chat worker). */
export function recordChatTurn(
	client: { mutation(ref: typeof recordTurnRef, args: FakeTurn): Promise<unknown> },
	turn: FakeTurn,
): Promise<unknown> {
	return client.mutation(recordTurnRef, turn)
}
