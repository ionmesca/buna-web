// Which evening the Plan asks a dinner for (pure): the one after the last planned, while fewer than three
// stand in a row from tonight. An open evening among planned ones is somebody's choice, and nobody asks; nor for
// one whose dinner was skipped.
import type { Day } from "@/lib/days"
import type { Evening } from "./evenings"

/** With this many dinners ahead there is nothing to ask. */
const ENOUGH = 3

/** From this hour on, tonight's dinner is over. */
export const LATE_HOUR = 21

export const isLate = (now: number) => new Date(now).getHours() >= LATE_HOUR

const isOpen = (evening: Evening | undefined) => evening?.state === "empty"

export function askedEvening(evenings: readonly Evening[], late = false): Day | undefined {
	const ahead = evenings.filter((one, i) => !one.skipped && !(late && i === 0 && isOpen(one)))
	const next = ahead.findIndex(isOpen)
	if (next < 0 || next >= ENOUGH || !ahead.slice(next).every(isOpen)) return undefined
	return ahead[next]?.day
}

/** The one green button of the list: for tonight's dinner, for what was suggested, or for the next one. */
export function nextUp(evenings: readonly Evening[], keeps: boolean): "tonight" | "keep" | "ask" {
	const state = evenings[0]?.state
	if (state === "planned") return "tonight"
	if (keeps) return "keep"
	return state === "suggested" ? "tonight" : "ask"
}

/** The evening in the card beside the list: the one somebody chose, or, once one has got its dinner there,
 *  the next to ask for, and tonight again when there are enough. Before that tonight comes first, until it
 *  is cooked and they have said how it was. */
export function eveningBeside(
	evenings: readonly Evening[],
	{ day, chosen, filled }: { day?: Day | undefined; chosen: Day | null; filled: Day | null },
): Evening | undefined {
	// A day that is over is no longer among them.
	const at = (wanted: Day | null | undefined) => evenings.find((one) => one.day === wanted)
	const [tonight] = evenings
	const picked = at(chosen)
	if (picked) return picked
	const last = at(filled)
	const enough = evenings.slice(0, ENOUGH).every((one) => !isOpen(one))
	if (last) return isOpen(last) ? last : (at(day) ?? (enough ? tonight : last))
	const waits = tonight?.state === "cooked" ? !tonight.meal?.sentiment : tonight?.state !== "empty"
	return waits ? tonight : (at(day) ?? tonight)
}
