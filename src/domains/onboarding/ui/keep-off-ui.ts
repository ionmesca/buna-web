// Keep off as the screen shows it (prototype v5.1 › Keep off): whose list the seat control is
// editing, each chip's state in that seat, which chips are on view, and what a typed word adds.
// Pure, so the seat rules are tested without a browser.
import {
	EU_ALLERGENS,
	type KeepOffPick,
	type KeepOffWho,
	mapTypedWord,
	QUICK_PICKS,
} from "../allergens"

export const EVERYONE = "Everyone"

/** Picked: on for this seat. Inherited: on for everyone, seen from a person's seat (not a toggle). */
export type ChipState = "picked" | "inherited" | "unpicked"

const has = (picks: readonly KeepOffPick[], item: string, who: KeepOffWho) =>
	picks.some((pick) => pick.item === item && pick.who === who)

export function chipState(
	picks: readonly KeepOffPick[],
	item: string,
	seat: KeepOffWho,
): ChipState {
	if (seat !== EVERYONE && has(picks, item, EVERYONE)) return "inherited"
	return has(picks, item, seat) ? "picked" : "unpicked"
}

/** A tap in this seat. An inherited chip does not change from a person's seat. */
export function togglePick(
	picks: readonly KeepOffPick[],
	item: string,
	seat: KeepOffWho,
): KeepOffPick[] {
	const state = chipState(picks, item, seat)
	if (state === "inherited") return [...picks]
	if (state === "picked") return picks.filter((pick) => !(pick.item === item && pick.who === seat))
	return [...picks, { item, who: seat }]
}

const isQuick = (item: string) => (QUICK_PICKS as readonly string[]).includes(item)

/**
 * The chips on view: the three quick picks, the other eleven when More is open, then anything
 * picked from More or typed, in pick order, so collapsing More never hides a choice.
 */
export function visibleChips(picks: readonly KeepOffPick[], moreOpen: boolean): string[] {
	const shown: string[] = [...QUICK_PICKS]
	if (moreOpen) for (const item of EU_ALLERGENS) if (!isQuick(item)) shown.push(item)
	for (const { item } of picks) if (!shown.includes(item)) shown.push(item)
	return shown
}

/** The line under the seat control. */
export function seatHelp(seat: KeepOffWho): string {
	return seat === EVERYONE
		? "Allergies and foods to skip, for the whole table."
		: `Just for ${seat}. Dimmed ones apply to everyone.`
}

/** A person's own picks under their name: "Peanuts, sesame" (first as written, the rest lower). */
export function echoFor(picks: readonly KeepOffPick[], who: string): string | null {
	const items = picks.filter((pick) => pick.who === who).map((pick) => pick.item)
	if (items.length === 0) return null
	return items.map((item, index) => (index === 0 ? item : item.toLowerCase())).join(", ")
}

const parts = (text: string) =>
	text
		.split(",")
		.map((part) => part.trim().replace(/\s+/g, " "))
		.filter(Boolean)

const capitalise = (word: string) => word.charAt(0).toUpperCase() + word.slice(1)

const andList = (items: readonly string[]) =>
	items.length <= 1
		? (items[0] ?? "")
		: `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`

/** While typing: what the words widen to ("Shellfish adds Crustaceans and Molluscs"), or null. */
export function typedPreview(text: string): string | null {
	const lines = parts(text).flatMap((part) => {
		const mapped = mapTypedWord(part)
		return mapped?.widened ? [`${capitalise(part)} adds ${andList(mapped.items)}`] : []
	})
	return lines.length > 0 ? lines.join(". ") : null
}

/** Done in the field: each comma part becomes picks for the seat; synonyms pick the EU names. */
export function commitTyped(
	picks: readonly KeepOffPick[],
	text: string,
	seat: KeepOffWho,
): KeepOffPick[] {
	let next = [...picks]
	for (const part of parts(text)) {
		const items = mapTypedWord(part)?.items ?? [capitalise(part)]
		for (const item of items)
			if (chipState(next, item, seat) === "unpicked") next = [...next, { item, who: seat }]
	}
	return next
}

/** Picks for people no longer at the table go; everyone's picks stay. */
export function picksForTable(picks: readonly KeepOffPick[], names: readonly string[]) {
	return picks.filter((pick) => pick.who === EVERYONE || names.includes(pick.who))
}
