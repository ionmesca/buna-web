// Where in Cook a question was asked (pure): the recipe and its step, or one of its ingredients. Cook
// shows the questions of the place the person stands at; Chat says under each where it came from.
import type { ChatAbout } from "@/backend"
import { isStreaming, type LiveTurn } from "./machine"
import type { AskedAt, ThreadMessage, ThreadPage } from "./timeline"

export type { AskedAt, ChatAbout }

/** "Cheesecake, Filling, step 4", under a question in Chat. */
export const whereAsked = (about: AskedAt | undefined): string | undefined =>
	[about?.title, about?.place].filter(Boolean).join(", ") || undefined

/** An ingredient's questions are its own, whichever step it was opened from; a step's leave those out. */
export function sameSpot(a: ChatAbout, b: ChatAbout | undefined): boolean {
	if (a.recipeId !== b?.recipeId || a.ingredient !== b.ingredient) return false
	return a.ingredient !== undefined || a.step === b.step
}

/** The same question is only the same request where it was asked: in Chat, or at one place in Cook. */
export const samePlace = (a: ChatAbout | undefined, b: ChatAbout | undefined): boolean =>
	a ? sameSpot(a, b) && a.step === b?.step : b === undefined

/** What was asked and answered at `spot` in this sitting: last week's cook is not this one. */
function pageAt(page: ThreadPage, spot: ChatAbout, now: number): ThreadPage {
	const { currentSessionId, sessionExpiresAt } = page.sessionContext
	if (sessionExpiresAt !== null && now >= sessionExpiresAt) return { ...page, messages: [] }
	const asked = page.messages.filter(
		(m) => m.role === "user" && m.sessionId === currentSessionId && sameSpot(spot, m.about),
	)
	const runs = new Set(asked.flatMap((m) => m.runId ?? []))
	const answers = (m: ThreadMessage) =>
		m.role === "assistant" && m.runId !== undefined && runs.has(m.runId)
	return { ...page, messages: page.messages.filter((m) => asked.includes(m) || answers(m)) }
}

/** The thread's input with only what belongs to `spot`. */
export const askedAt = <
	T extends {
		page: ThreadPage | null
		live: readonly LiveTurn[]
		now: number
	},
>(
	input: T,
	spot: ChatAbout,
): T => {
	const page = input.page && pageAt(input.page, spot, input.now)
	// A turn that ran on this page and is saved in an earlier sitting went with that sitting. One still
	// being answered is this one's, and a backend that keeps no places keeps its answer here, too.
	const current = input.page?.sessionContext.currentSessionId
	const filed = new Set(
		input.page?.messages.filter((m) => m.sessionId !== current).map((m) => m.clientTurnId),
	)
	const gone = (turn: LiveTurn) => filed.has(turn.clientTurnId) && !isStreaming(turn)
	return {
		...input,
		page,
		live: input.live.filter((turn) => sameSpot(spot, turn.about) && !gone(turn)),
	}
}

/** What a question sent again carries: the place, without the names a saved row adds to it. */
export const spotOf = ({ title: _title, place: _place, ...spot }: AskedAt): ChatAbout => spot
