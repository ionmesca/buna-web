// Where in Cook a question was asked (pure): the recipe and its step, or one of its ingredients. Cook
// shows the questions of the place the person stands at; Chat says under each where it came from.
import type { ChatAbout } from "@/backend"
import type { Talk } from "./sitting"
import type { AskedAt, ThreadMessage } from "./timeline"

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
export function askedAt<T extends Talk>(talk: T, spot: ChatAbout): T {
	const { page, live } = talk
	const asked = page?.messages.filter((m) => m.role === "user" && sameSpot(spot, m.about)) ?? []
	const runs = new Set(asked.flatMap((m) => m.runId ?? []))
	const answers = (m: ThreadMessage) =>
		m.role === "assistant" && m.runId !== undefined && runs.has(m.runId)
	return {
		...talk,
		page: page && {
			...page,
			messages: page.messages.filter((m) => asked.includes(m) || answers(m)),
		},
		live: live.filter((turn) => sameSpot(spot, turn.about)),
	}
}

/** What a question sent again carries: the place, without the names a saved row adds to it. */
export const spotOf = ({ title: _title, place: _place, ...spot }: AskedAt): ChatAbout => spot
