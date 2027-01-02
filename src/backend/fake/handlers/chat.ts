// Fake Chat functions (S8 owns agent/chat:*, agent/sessions:* and
// agent/proposals:* in the fake, docs/owners.md): the thread with its session attribution, the
// status gate, History, and accepting a recommendation (chat-proposals.ts).
// `fake/chat:recordTurn` stands in for the backend's chat worker, which writes the user row at
// admission and the reply at the end of the stream; tests and the demo call it through
// `recordChatTurn` after a scripted turn plays.
import { makeFunctionReference } from "convex/server"
import type { ChatAbout } from "../../chat-about"
import type { FakeDoc } from "../db"
import type { FakeContext, FakeHandlers } from "../live-queries"
import { recordChange } from "./change-log"
import { acceptRecommendation, activeListId } from "./chat-proposals"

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
	const isOver = typeof open?.expiresAt === "number" && open.expiresAt <= at
	if (open && isOver) ctx.db.patch(open._id, { filedAt: at })
	else if (open) {
		ctx.db.patch(open._id, { lastMessageAt: at })
		return open._id
	}
	return ctx.db.insert(SESSIONS, { startedAt: at, lastMessageAt: at })
}

const PREVIEW = "/agent/chat/attachments/preview"

/** A saved photo's metadata, with the private route that reads it (never the slot it came from). */
function photosOut(id: string, row: FakeDoc) {
	if (!Array.isArray(row.attachments)) return []
	return (row.attachments as Raw[]).map((photo) => ({
		...photo,
		previewPath: `${PREVIEW}?messageId=${encodeURIComponent(id)}&index=${photo.index}`,
	}))
}

function messageOut(row: FakeDoc, first: ReadonlySet<string>, current: string | null) {
	const { _id, _creationTime, attachmentSessionIds: _slots, ...fields } = row
	return {
		...fields,
		id: _id,
		attachments: photosOut(_id, row),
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
	const messages = ctx.db
		.all(MESSAGES)
		.filter((m) => m.sessionId === session._id)
		.sort(byTime)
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
		firstAsked: messages.find((m) => m.role === "user" && String(m.content).trim())?.content,
		messages,
	}
}

/** A turn as the backend's chat worker would persist it. */
export type FakeTurn = {
	message: string
	clientTurnId: string
	runId: string
	reply?: string
	/** Stopped before it was answered. */
	stopped?: boolean
	reasoning?: string
	appliedActions?: Raw[]
	results?: Raw[]
	/** The photo the turn carried, by its upload slot (fake/photos.ts). */
	attachmentSessionIds?: string[]
	/** Asked from Cook: the recipe and where in it. */
	about?: ChatAbout
}

/** The place as the backend saves it on the user row: with the recipe's title, and the step as Cook counts
 *  it, from 1 within its part, or in the whole recipe where it has none. A recipe it cannot find leaves the question without one. */
function savedPlace(ctx: FakeContext, about: ChatAbout | undefined) {
	const recipe = about && ctx.db.get(about.recipeId)
	if (!recipe) return {}
	const parts = (recipe.steps as { section?: string }[]).map((step) => step.section?.trim())
	const { step } = about
	if (step === undefined) return { about: { ...about, title: recipe.title } }
	let first = step
	while (first > 0 && parts[first - 1] === parts[step]) first -= 1
	const place = parts[step] ? `${parts[step]}, step ${step - first + 1}` : `step ${step + 1}`
	return { about: { ...about, title: recipe.title, place } }
}

/** The turn's photos as the backend saves them on the user row: metadata only. */
function savedPhotos(ctx: FakeContext, slots: readonly string[]) {
	return slots.flatMap((slot, index) => {
		const upload = ctx.db.get(slot)
		if (upload?.status !== "finalized") return []
		ctx.db.patch(slot, { status: "claimed" })
		const { contentType, byteSize, displayName } = upload
		return [{ index, contentType, byteSize, ...(displayName ? { displayName } : {}) }]
	})
}

/**
 * What a scripted change writes, by kind, each under its run so undo_run reverses it: list items
 * on the active list, a planned slot (carried on the receipt, as the backend does), or for any
 * other kind a stand-in row.
 */
function applyChange(ctx: FakeContext, runId: string, action: Raw): Raw {
	const at = ctx.now()
	if (action.kind === "add_shopping_items") {
		const listId = activeListId(ctx)
		const items = Array.isArray(action.shoppingItems) ? (action.shoppingItems as Raw[]) : []
		for (const item of items) {
			const itemId = ctx.db.insert("shoppingItems", {
				listId,
				name: item.name,
				category: item.category ?? "other",
				checked: false,
				source: "agent",
			})
			recordChange(ctx, runId, itemId, { archivedAt: at })
		}
		return action
	}
	if (/slot|plan|meal/i.test(String(action.kind))) {
		const recipe = ctx.db.all("recipes").find((row) => row.title === action.recipeTitle)
		const slotId = ctx.db.insert("mealSlots", {
			title: action.recipeTitle,
			recipeId: recipe?._id,
			date: action.date,
			mealType: action.mealType ?? "dinner",
			status: "accepted",
		})
		recordChange(ctx, runId, slotId, { deletedAt: at })
		return action.slotId ? action : { ...action, slotId }
	}
	const effectId = ctx.db.insert("fakeEffects", { kind: action.kind })
	recordChange(ctx, runId, effectId, { deletedAt: at })
	return action
}

function recordTurn(ctx: FakeContext, turn: FakeTurn) {
	const at = ctx.now()
	const { message, clientTurnId, runId } = turn
	const slots = turn.attachmentSessionIds ?? []
	// The reply belongs to its question's sitting, also where that was filed meanwhile.
	const question = ctx.db.all(MESSAGES).find((m) => m.clientTurnId === clientTurnId)
	const sessionId = question ? question.sessionId : ensureSession(ctx, at)
	const executionState = turn.reply === undefined && !turn.stopped ? "running" : "settled"
	if (question) ctx.db.patch(question._id, { executionState })
	else
		ctx.db.insert(MESSAGES, {
			role: "user",
			content: message,
			clientTurnId,
			runId,
			executionState,
			createdAt: at,
			sessionId,
			...savedPlace(ctx, turn.about),
			...(slots.length > 0
				? { attachments: savedPhotos(ctx, slots), attachmentSessionIds: slots }
				: {}),
		})
	if (turn.reply === undefined) return null
	const appliedActions = (turn.appliedActions ?? []).map((action) =>
		applyChange(ctx, typeof action.runId === "string" ? action.runId : runId, action),
	)
	ctx.db.insert(MESSAGES, {
		role: "assistant",
		content: turn.reply,
		reasoning: turn.reasoning,
		appliedActions,
		results: turn.results ?? [],
		runId,
		createdAt: at + 1,
		sessionId,
	})
	// The reply a suggestion stands in, which its Use changes.
	for (const { id } of turn.results ?? [])
		if (typeof id === "string" && ctx.db.get(id)) ctx.db.patch(id, { runId })
	return null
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
	"agent/proposals:acceptRecommendation": acceptRecommendation,
	"fake/chat:recordTurn": recordTurn,
}

const recordTurnRef = makeFunctionReference<"mutation", FakeTurn, null>("fake/chat:recordTurn")

/** Persists a turn through the fake client, so every live query sees it (the fake chat worker). */
export function recordChatTurn(
	client: { mutation(ref: typeof recordTurnRef, args: FakeTurn): Promise<unknown> },
	turn: FakeTurn,
): Promise<unknown> {
	return client.mutation(recordTurnRef, turn)
}
