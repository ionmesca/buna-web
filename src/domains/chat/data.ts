// Chat's reads, each a live query with an edge parse (src/backend/schemas/chat.ts). The thread is
// agent/chat:listMessages (the household's record, with session attribution); the rest feed the
// gates, the empty room's nudges and History.
import { api, type Id, type Loadable, querySpec, useBackendQuery } from "@/backend"
import {
	type ChatPage,
	type ChatStatus,
	chatPageSchema,
	chatStatusSchema,
	type ProactiveSignal,
	proactiveSignalsSchema,
	type SessionDetail,
	type SessionSummary,
	sessionDetailSchema,
	sessionListSchema,
} from "@/backend/schemas/chat"

export type { ChatPage, ChatStatus, ProactiveSignal, SessionDetail, SessionSummary }

/** The backend's page size for the thread (MAX_CHAT_HISTORY). */
export const THREAD_LIMIT = 100

export const chatPageQuery = querySpec(
	api.agent.chat.listMessages,
	{ limit: THREAD_LIMIT },
	(raw) => chatPageSchema.parse(raw),
)

export function useChatPage(): Loadable<ChatPage> {
	return useBackendQuery(chatPageQuery)
}

export function useChatStatus(): Loadable<ChatStatus> {
	return useBackendQuery(
		querySpec(api.agent.chat.getChatStatus, {}, (raw) => chatStatusSchema.parse(raw)),
	)
}

export function useProactiveSignals(skip: boolean): Loadable<ProactiveSignal[]> {
	return useBackendQuery(
		skip
			? "skip"
			: querySpec(api.agent.proactive.proactiveSignals, { limit: 3 }, (raw) =>
					proactiveSignalsSchema.parse(raw),
				),
	)
}

export function useSessions(): Loadable<SessionSummary[]> {
	return useBackendQuery(
		querySpec(api.agent.sessions.listSessions, { limit: 50 }, (raw) =>
			sessionListSchema.parse(raw),
		),
	)
}

export function useSession(sessionId: string | undefined): Loadable<SessionDetail> {
	return useBackendQuery(
		sessionId
			? querySpec(
					api.agent.sessions.getSession,
					{ sessionId: sessionId as Id<"agentSessions"> },
					(raw) => sessionDetailSchema.parse(raw),
				)
			: "skip",
	)
}

/** Whether Ask can take a message, and why not when it can't (the gates' copy keys off this). */
export type ChatGate = "open" | "off" | "quota" | "not_entitled"

export function gateOf(status: ChatStatus): ChatGate {
	if (!status.enabled) return "off"
	const entitlement = status.entitlement
	if (!entitlement || entitlement.allowed) return "open"
	if (entitlement.reason === "quota_exceeded") return "quota"
	if (entitlement.reason === "in_app_agent_disabled") return "off"
	return "not_entitled"
}
