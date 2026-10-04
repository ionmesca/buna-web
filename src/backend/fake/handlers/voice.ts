// Fake `agent/live:*` functions (S9): the gates a start runs (consent, an empty offer), one active
// call per person (a newer start ends the one it replaces), submits deduped per delegation, a turn
// that stays running until a test settles it in the db, and usage reports that end a call when final.
// The wire shapes are convex/agent/live.ts's.
import type { FakeContext, FakeHandlers } from "../live-queries"

const SESSIONS = "agentVoiceSessions"
const TURNS = "voiceTurns"
const LIMITS = { quietMs: 240_000, quietWarningMs: 30_000, maxSessionMs: 3_600_000 }

interface Line {
	speaker: "user" | "assistant"
	text: string
	startMs: number
	endMs: number
}

const live = (ctx: FakeContext, id: string) => {
	const row = ctx.db.get(id)
	return row && row.status === "active" ? row : null
}

const lastEnd = (lines: Line[]) => Math.max(0, ...lines.map((line) => line.endMs))

export const voiceHandlers: FakeHandlers = {
	"agent/live:startLiveSession": (
		ctx: FakeContext,
		args: { sdp: string; consent: boolean; replacesSessionRowId?: string },
	) => {
		if (!args.consent) return { ok: false, error: "consent_required" }
		if (!args.sdp.trim()) return { ok: false, error: "bad_offer" }
		for (const row of ctx.db.all(SESSIONS))
			if (row.status === "active")
				ctx.db.patch(row._id, { status: "ended", closeReason: "superseded" })
		const count = ctx.db.all(SESSIONS).length + 1
		const liveSessionId = `live_fake_${count}`
		const sessionRowId = ctx.db.insert(SESSIONS, { status: "active", liveSessionId, seconds: 0 })
		return {
			ok: true,
			engine: "live",
			sessionRowId,
			liveSessionId,
			answerSdp: "v=0 fake-answer",
			limits: LIMITS,
		}
	},
	"agent/live:submitVoiceTurn": (
		ctx: FakeContext,
		args: { sessionRowId: string; delegationId: string; transcript: Line[] },
	) => {
		const row = live(ctx, args.sessionRowId)
		if (!row) return { status: "rejected", error: "session_not_live" }
		const key = `${row.liveSessionId}:${args.delegationId}`
		const existing = ctx.db.all(TURNS).find((turn) => turn.key === key)
		const consumedThroughMs = lastEnd(args.transcript)
		if (existing)
			return { status: "duplicate", runId: existing.runId, clientTurnId: key, consumedThroughMs }
		const request = args.transcript.filter((line) => line.speaker === "user" && line.text.trim())
		if (request.length === 0) return { status: "empty", consumedThroughMs }
		const runId = `run_fake_${ctx.db.all(TURNS).length + 1}`
		ctx.db.insert(TURNS, {
			key,
			sessionRowId: args.sessionRowId,
			delegationId: args.delegationId,
			runId,
			state: "running",
			changes: [],
		})
		return {
			status: "admitted",
			disposition: "running",
			runId,
			clientTurnId: key,
			consumedThroughMs,
		}
	},
	"agent/live:voiceTurn": (
		ctx: FakeContext,
		args: { sessionRowId: string; delegationId: string },
	) => {
		const turn = ctx.db
			.all(TURNS)
			.find((t) => t.sessionRowId === args.sessionRowId && t.delegationId === args.delegationId)
		if (!turn) return null
		const { runId, state, changes, outcome, speech } = turn
		return { runId, state, changes, ...(outcome ? { outcome } : {}), ...(speech ? { speech } : {}) }
	},
	"agent/live:voiceFeed": (_ctx: FakeContext, args: { sinceMs: number }) => ({
		lines: [],
		cursorMs: args.sinceMs,
	}),
	"agent/live:recordVoiceExchange": (
		ctx: FakeContext,
		args: { sessionRowId: string; transcript: Line[] },
	) =>
		ctx.db.get(args.sessionRowId)
			? { recorded: args.transcript.length, consumedThroughMs: lastEnd(args.transcript) }
			: { recorded: 0, consumedThroughMs: 0 },
	"agent/live:reportVoiceUsage": (
		ctx: FakeContext,
		args: { sessionRowId: string; seconds: number; final: boolean },
	) => {
		const row = ctx.db.get(args.sessionRowId)
		if (!row) return { continue: false }
		const active = row.status === "active"
		ctx.db.patch(row._id, {
			seconds: Math.max(Number(row.seconds) || 0, args.seconds),
			...(args.final && active ? { status: "ended" } : {}),
		})
		return { continue: active && !args.final }
	},
}
