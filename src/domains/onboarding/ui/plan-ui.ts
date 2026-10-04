// The first plan as the "Next 3 days" step words it. Pure.
import type { RecommendationCard } from "@/backend/schemas/onboarding"

const WEEKDAY = new Intl.DateTimeFormat("en-GB", { weekday: "long", timeZone: "UTC" })

/** "Tonight" for today, else the weekday ("Thursday"); dates are the person's own YYYY-MM-DD. */
export function dayLabel(date: string | undefined, today: string): string | null {
	if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null
	if (date === today) return "Tonight"
	return WEEKDAY.format(new Date(`${date}T12:00:00Z`))
}

export type CardStatus = "kept" | "left_out" | "planned" | "failed"

/** One card's status: planned once the backend accepted it; else failed, left out or kept. */
export function cardStatus(
	card: Pick<RecommendationCard, "id" | "state">,
	leftOut: readonly string[],
	failed: readonly string[],
): CardStatus {
	if (card.state === "accepted") return "planned"
	if (failed.includes(card.id)) return "failed"
	return leftOut.includes(card.id) ? "left_out" : "kept"
}

/** The cards "Plan my meals" still has to add, in order. */
export function toPlan(
	cards: ReadonlyArray<Pick<RecommendationCard, "id" | "state">>,
	leftOut: readonly string[],
): string[] {
	return cards
		.filter((card) => card.state !== "accepted" && !leftOut.includes(card.id))
		.map((card) => card.id)
}
