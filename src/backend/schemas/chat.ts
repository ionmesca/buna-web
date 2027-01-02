// Edge parse for Chat reads whose backend returns are `v.any()` or loosely typed (agent/chat:listMessages,
// agent/sessions:*, agent/proactive:proactiveSignals). Loose on purpose, like native's tolerant
// decoders (ChatSessionBoundary.swift, AgentModels.swift): a row with a bad field keeps its other
// fields, a bad element of an array is dropped, and a deployment that predates a field renders the
// way it did before. The Chat package owns this file's consumers.
import { z } from "zod/mini"

/** An array whose bad elements are dropped instead of failing the whole read. */
function lenientArray<T extends z.ZodMiniType>(element: T) {
	return z.pipe(
		z.catch(z.array(z.unknown()), []),
		z.transform((items) =>
			items.flatMap((item) => {
				const parsed = element.safeParse(item)
				return parsed.success ? [parsed.data as z.output<T>] : []
			}),
		),
	)
}

const optionalString = z.catch(z.optional(z.string()), undefined)
const record = z.record(z.string(), z.unknown())

/** One applied change on an assistant row (appliedActionValidator in convex/agent/chat.ts). */
const appliedActionSchema = z.looseObject({
	kind: z.catch(z.string(), ""),
	runId: optionalString,
	undone: z.catch(z.optional(z.boolean()), undefined),
})

/** A photo saved on a user row: metadata and the private route that reads it (convex/agent/chat.ts). */
const savedPhotoSchema = z.object({
	index: z.number(),
	contentType: z.string(),
	byteSize: z.number(),
	displayName: optionalString,
	previewPath: optionalString,
})

const optionalNumber = z.catch(z.optional(z.number()), undefined)

/** Where in Cook the person asked: the recipe by the title it had, and the step as Cook counts it. */
const aboutSchema = z.object({
	recipeId: z.string(),
	title: optionalString,
	place: optionalString,
	step: optionalNumber,
	ingredient: optionalNumber,
	servings: optionalNumber,
	units: z.catch(z.optional(z.enum(["metric", "us"])), undefined),
})

export const chatMessageSchema = z.looseObject({
	id: optionalString,
	role: z.catch(z.enum(["user", "assistant"]), "assistant"),
	content: z.catch(z.string(), ""),
	reasoning: optionalString,
	appliedActions: lenientArray(appliedActionSchema),
	results: lenientArray(record),
	runId: optionalString,
	clientTurnId: optionalString,
	attachments: lenientArray(savedPhotoSchema),
	about: z.catch(z.optional(aboutSchema), undefined),
	executionState: z.catch(
		z.optional(z.enum(["queued", "running", "settled", "failed"])),
		undefined,
	),
	replyComplete: z.catch(z.optional(z.boolean()), undefined),
	createdAt: z.catch(z.number(), 0),
	sessionId: z.catch(z.optional(z.nullable(z.string())), null),
	startsSession: z.catch(z.boolean(), false),
	inModelContext: z.catch(z.boolean(), false),
})

export type ChatMessageRow = z.output<typeof chatMessageSchema>

const sessionContextSchema = z.object({
	currentSessionId: z.catch(z.nullable(z.string()), null),
	sessionExpiresAt: z.catch(z.nullable(z.number()), null),
	replay: z.catch(z.object({ carryoverMessages: z.catch(z.number(), 10) }), {
		carryoverMessages: 10,
	}),
})

const NO_SESSION = {
	currentSessionId: null,
	sessionExpiresAt: null,
	replay: { carryoverMessages: 10 },
}

/** `agent/chat:listMessages`: the household's thread, oldest first, with session attribution. */
export const chatPageSchema = z.object({
	messages: lenientArray(chatMessageSchema),
	sessionContext: z.catch(sessionContextSchema, NO_SESSION),
})

export type ChatPage = z.output<typeof chatPageSchema>

/** `agent/chat:getChatStatus`: whether this install hosts the agent, and whether we may use it. */
export const chatStatusSchema = z.object({
	enabled: z.catch(z.boolean(), false),
	entitlement: z.catch(
		z.nullable(
			z.object({
				allowed: z.catch(z.boolean(), true),
				reason: z.catch(
					z.optional(z.enum(["in_app_agent_disabled", "not_entitled", "quota_exceeded"])),
					undefined,
				),
				limit: z.catch(z.optional(z.number()), undefined),
				current: z.catch(z.optional(z.number()), undefined),
			}),
		),
		null,
	),
})

export type ChatStatus = z.output<typeof chatStatusSchema>

const sessionSummarySchema = z.looseObject({
	id: z.string(),
	title: z.catch(z.string(), "Chat"),
	startedAt: z.catch(z.number(), 0),
	lastMessageAt: z.catch(z.number(), 0),
	filedAt: z.catch(z.nullable(z.number()), null),
	open: z.catch(z.boolean(), false),
	messageCount: z.catch(z.number(), 0),
})

/** `agent/sessions:listSessions`: past sittings, newest first. */
export const sessionListSchema = lenientArray(sessionSummarySchema)

export type SessionSummary = z.output<typeof sessionSummarySchema>

/** `agent/sessions:getSession`: one sitting's transcript, or null when it is not ours. */
export const sessionDetailSchema = z.catch(
	z.nullable(z.extend(sessionSummarySchema, { messages: lenientArray(chatMessageSchema) })),
	null,
)

export type SessionDetail = z.output<typeof sessionDetailSchema>

const signalSchema = z.looseObject({
	id: z.string(),
	kind: z.catch(z.string(), "other"),
	message: z.string(),
	suggestedPrompt: z.string(),
	date: optionalString,
})

/** `agent/proactive:proactiveSignals`: nudges for an empty Chat, each a ready-to-send prompt. */
export const proactiveSignalsSchema = z.pipe(
	z.catch(z.object({ signals: lenientArray(signalSchema) }), { signals: [] }),
	z.transform((value) => value.signals),
)

export type ProactiveSignal = z.output<typeof signalSchema>
