// What belongs to the talk that is on (pure). A sitting ends by itself after some quiet hours or with the day,
// by the backend's own clock; Chat then opens on tonight, and History has what was said before.
import { isActive, type LiveTurn } from "./machine"
import type { ThreadMessage, ThreadPage } from "./timeline"

/** A talk that ends at midnight is not taken out of the hands of somebody still reading it. */
const READING_MS = 30 * 60_000

export interface Talk {
	page: ThreadPage | null
	live: readonly LiveTurn[]
	now: number
}

/** Whether the open sitting is over, though nobody has started the next. */
export function isOver({ messages, sessionContext }: ThreadPage, now: number): boolean {
	const ends = sessionContext.sessionExpiresAt
	return ends !== null && now >= ends && now - (messages.at(-1)?.createdAt ?? 0) >= READING_MS
}

/** The talk without what an earlier sitting holds. */
export function thisSitting<T extends Talk>(talk: T): T {
	const { page, live, now } = talk
	if (!page) return talk
	const current = page.sessionContext.currentSessionId
	const isKept = page.messages.some(({ sessionId }) => sessionId)
	const isPast = isOver(page, now)
	// None is open, or the backend keeps no sittings and it is all one talk.
	const isHere = ({ sessionId }: ThreadMessage) =>
		!isPast && (current ? sessionId === current : !isKept)
	// What was asked from this page may be filed while Buna answers it (New chat, midnight, somebody else
	// here). Its question and answer stay until they had time to be read.
	const left = new Set(page.messages.filter((m) => !isHere(m)).map((m) => m.clientTurnId))
	const mine = live.filter(
		(turn) =>
			// One that never reached the backend is in no History: it stays until it is sent or the page closes.
			isActive(turn) || now - turn.sentAt < READING_MS || !left.has(turn.clientTurnId),
	)
	const turns = new Set(mine.map((turn) => turn.clientTurnId))
	const asked = page.messages.filter((m) => m.clientTurnId && turns.has(m.clientTurnId))
	const runs = new Set([...mine, ...asked].flatMap(({ runId }) => runId ?? []))
	const isMine = ({ clientTurnId, runId }: ThreadMessage) =>
		(clientTurnId && turns.has(clientTurnId)) || (runId && runs.has(runId))
	return {
		...talk,
		page: { ...page, messages: page.messages.filter((m) => isHere(m) || isMine(m)) },
		live: mine,
	}
}

/** What each sitting began with, by its id: how people know their own talks. One whose beginning is no longer
 *  among these messages has none. */
export function askedFirst(messages: readonly ThreadMessage[]): Map<string, string> {
	const whole = new Set(messages.flatMap((m) => (m.startsSession && m.sessionId) || []))
	const first = new Map<string, string>()
	for (const { role, content, sessionId, runId } of messages) {
		// The first steps are ticked, and their turn is written by the backend.
		if (role !== "user" || !content.trim() || runId?.startsWith("onboarding_")) continue
		if (sessionId && whole.has(sessionId) && !first.has(sessionId))
			first.set(sessionId, content.trim())
	}
	return first
}
