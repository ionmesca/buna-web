// Where in Cook a question was asked (pure): the recipe and its step, or one of its ingredients. Cook
// shows the questions of the place the person stands at; Chat says under each where it came from.
import type { ChatAbout } from "@/backend"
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
	T extends { page: ThreadPage | null; live: readonly { about?: ChatAbout }[]; now: number },
>(
	input: T,
	spot: ChatAbout,
): T => ({
	...input,
	page: input.page && pageAt(input.page, spot, input.now),
	live: input.live.filter((turn) => sameSpot(spot, turn.about)),
})

/** What a question sent again carries: the place, without the names a saved row adds to it. */
export const spotOf = ({ title: _title, place: _place, ...spot }: AskedAt): ChatAbout => spot
