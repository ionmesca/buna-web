// Edge parse for Chat reads whose backend returns are `v.any()` or loosely typed (agent/chat:listMessages,
// agent/sessions:*, agent/proactive:proactiveSignals). Loose on purpose, like native's tolerant
// decoders (ChatSessionBoundary.swift, AgentModels.swift): a row with a bad field keeps its other
// fields, a bad element of an array is dropped, and a deployment that predates a field renders the
// way it did before. The Chat package owns this file's consumers.
import { z } from "zod"

/** An array whose bad elements are dropped instead of failing the whole read. */
function lenientArray<T extends z.ZodType>(element: T) {
	return z
		.array(z.unknown())
		.catch([])
		.transform((items) =>
			items.flatMap((item) => {
				const parsed = element.safeParse(item)
				return parsed.success ? [parsed.data as z.output<T>] : []
			}),
		)
}

const optionalString = z.string().optional().catch(undefined)
const record = z.record(z.string(), z.unknown())

/** One applied change on an assistant row (appliedActionValidator in convex/agent/chat.ts). */
const appliedActionSchema = z.looseObject({
	kind: z.string().catch(""),
	runId: optionalString,
	undone: z.boolean().optional().catch(undefined),
})

/** A photo saved on a user row: metadata and the private route that reads it (convex/agent/chat.ts). */
const savedPhotoSchema = z.object({
	index: z.number(),
	contentType: z.string(),
	byteSize: z.number(),
	displayName: optionalString,
	previewPath: optionalString,
})

export const chatMessageSchema = z.looseObject({
	id: optionalString,
	role: z.enum(["user", "assistant"]).catch("assistant"),
	content: z.string().catch(""),
	reasoning: optionalString,
	appliedActions: lenientArray(appliedActionSchema),
	results: lenientArray(record),
	runId: optionalString,
	clientTurnId: optionalString,
	attachments: lenientArray(savedPhotoSchema),
	executionState: z.enum(["queued", "running", "settled", "failed"]).optional().catch(undefined),
	replyComplete: z.boolean().optional().catch(undefined),
	createdAt: z.number().catch(0),
	sessionId: z.string().nullable().optional().catch(null),
	startsSession: z.boolean().catch(false),
	inModelContext: z.boolean().catch(false),
})

export type ChatMessageRow = z.output<typeof chatMessageSchema>

const sessionContextSchema = z.object({
	currentSessionId: z.string().nullable().catch(null),
	sessionExpiresAt: z.number().nullable().catch(null),
	replay: z.object({ carryoverMessages: z.number().catch(10) }).catch({ carryoverMessages: 10 }),
})

const NO_SESSION = {
	currentSessionId: null,
	sessionExpiresAt: null,
	replay: { carryoverMessages: 10 },
}

/** `agent/chat:listMessages`: the household's thread, oldest first, with session attribution. */
export const chatPageSchema = z.object({
	messages: lenientArray(chatMessageSchema),
	sessionContext: sessionContextSchema.catch(NO_SESSION),
})

export type ChatPage = z.output<typeof chatPageSchema>

/** `agent/chat:getChatStatus`: whether this install hosts the agent, and whether we may use it. */
export const chatStatusSchema = z.object({
	enabled: z.boolean().catch(false),
	entitlement: z
		.object({
			allowed: z.boolean().catch(true),
			reason: z
				.enum(["in_app_agent_disabled", "not_entitled", "quota_exceeded"])
				.optional()
				.catch(undefined),
			limit: z.number().optional().catch(undefined),
			current: z.number().optional().catch(undefined),
		})
		.nullable()
		.catch(null),
})

export type ChatStatus = z.output<typeof chatStatusSchema>

const sessionSummarySchema = z.looseObject({
	id: z.string(),
	title: z.string().catch("Chat"),
	startedAt: z.number().catch(0),
	lastMessageAt: z.number().catch(0),
	filedAt: z.number().nullable().catch(null),
	open: z.boolean().catch(false),
	messageCount: z.number().catch(0),
})

/** `agent/sessions:listSessions`: past sittings, newest first. */
export const sessionListSchema = lenientArray(sessionSummarySchema)

export type SessionSummary = z.output<typeof sessionSummarySchema>

/** `agent/sessions:getSession`: one sitting's transcript, or null when it is not ours. */
export const sessionDetailSchema = sessionSummarySchema
	.extend({ messages: lenientArray(chatMessageSchema) })
	.nullable()
	.catch(null)

export type SessionDetail = z.output<typeof sessionDetailSchema>

const signalSchema = z.looseObject({
	id: z.string(),
	kind: z.string().catch("other"),
	message: z.string(),
	suggestedPrompt: z.string(),
	date: optionalString,
})

/** `agent/proactive:proactiveSignals`: nudges for an empty Chat, each a ready-to-send prompt. */
export const proactiveSignalsSchema = z
	.object({ signals: lenientArray(signalSchema) })
	.catch({ signals: [] })
	.transform((value) => value.signals)

export type ProactiveSignal = z.output<typeof signalSchema>
