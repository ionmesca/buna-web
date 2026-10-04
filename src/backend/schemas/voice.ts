// Edge parse for the `agent/live:*` answers, whose backend returns are `v.any()`. Loose: unknown
// fields pass. Shapes follow native LiveVoiceBackend.swift and buna-agent convex/agent/live.ts. An
// answer that does not parse becomes the closest honest failure, never a crash in the call.
import { z } from "zod"
import type { LiveFeedPage, LiveStart, LiveSubmit, LiveTurn, UsageAnswer } from "../voice-port"

const limits = z.looseObject({
	quietMs: z.number(),
	quietWarningMs: z.number(),
	maxSessionMs: z.number(),
})

const started = z.looseObject({
	ok: z.literal(true),
	sessionRowId: z.string().min(1),
	liveSessionId: z.string().min(1),
	answerSdp: z.string().min(1),
	limits: limits.optional(),
})

const refused = z.looseObject({ ok: z.literal(false), error: z.string().default("unknown") })

export function parseLiveStart(raw: unknown): LiveStart {
	const ok = started.safeParse(raw)
	if (ok.success) {
		const { sessionRowId, liveSessionId, answerSdp, limits: given } = ok.data
		return { ok: true, sessionRowId, liveSessionId, answerSdp, ...(given ? { limits: given } : {}) }
	}
	const no = refused.safeParse(raw)
	return { ok: false, error: no.success ? no.data.error : "upstream_failed" }
}

const submit = z.discriminatedUnion("status", [
	z.looseObject({
		status: z.enum(["admitted", "duplicate"]),
		runId: z.string(),
		consumedThroughMs: z.number().optional(),
	}),
	z.looseObject({ status: z.literal("empty"), consumedThroughMs: z.number() }),
	z.looseObject({ status: z.literal("queue_full") }),
	z.looseObject({ status: z.literal("rejected"), error: z.string().default("rejected") }),
])

export function parseLiveSubmit(raw: unknown): LiveSubmit {
	const parsed = submit.safeParse(raw)
	if (!parsed.success) return { status: "rejected", error: "unexpected_answer" }
	const value = parsed.data
	switch (value.status) {
		case "admitted":
		case "duplicate":
			return {
				status: value.status,
				runId: value.runId,
				...(value.consumedThroughMs === undefined
					? {}
					: { consumedThroughMs: value.consumedThroughMs }),
			}
		case "empty":
			return { status: "empty", consumedThroughMs: value.consumedThroughMs }
		case "queue_full":
			return { status: "queue_full" }
		default:
			return { status: "rejected", error: value.error }
	}
}

const turn = z.looseObject({
	runId: z.string(),
	state: z.enum(["queued", "running", "settled"]),
	outcome: z.string().optional(),
	changes: z.array(z.looseObject({ key: z.string(), summary: z.string() })).default([]),
	speech: z.string().optional(),
})

/** null while the turn has no row yet (or an answer that does not parse: keep waiting). */
export function parseLiveTurn(raw: unknown): LiveTurn | null {
	const parsed = turn.safeParse(raw)
	if (!parsed.success) return null
	const { runId, state, outcome, changes, speech } = parsed.data
	return {
		runId,
		state,
		changes: changes.map(({ key, summary }) => ({ key, summary })),
		...(outcome === undefined ? {} : { outcome }),
		...(speech === undefined ? {} : { speech }),
	}
}

const feed = z.looseObject({
	lines: z.array(z.looseObject({ key: z.string(), at: z.number(), text: z.string() })).default([]),
	cursorMs: z.number(),
})

export function parseLiveFeed(raw: unknown, sinceMs: number): LiveFeedPage {
	const parsed = feed.safeParse(raw)
	if (!parsed.success) return { lines: [], cursorMs: sinceMs }
	return {
		lines: parsed.data.lines.map(({ key, at, text }) => ({ key, at, text })),
		cursorMs: parsed.data.cursorMs,
	}
}

const usage = z.looseObject({ continue: z.boolean(), reason: z.string().optional() })

/** An unreadable answer keeps the call going: the server's own watchdog and caps still hold. */
export function parseUsageAnswer(raw: unknown): UsageAnswer {
	const parsed = usage.safeParse(raw)
	if (!parsed.success) return { continue: true }
	return parsed.data.reason === undefined
		? { continue: parsed.data.continue }
		: { continue: parsed.data.continue, reason: parsed.data.reason }
}

const exchange = z.looseObject({ consumedThroughMs: z.number() })

export function parseExchange(raw: unknown): { consumedThroughMs: number } {
	const parsed = exchange.safeParse(raw)
	return { consumedThroughMs: parsed.success ? parsed.data.consumedThroughMs : 0 }
}
