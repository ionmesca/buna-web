// The second tap of a double tap. Where a press takes a thing away and the next one moves into its place,
// that tap would take the next one too, which nobody meant.
import { useRef } from "react"

/** It comes within this, and about here. */
const WITHIN_MS = 500
const NEAR_PX = 40

interface Press {
	clientX: number
	clientY: number
	timeStamp: number
}

/** Pure: whether this press is the second tap of the one before. */
export const isSecondTap = (before: Press | null, press: Press) =>
	before !== null &&
	press.timeStamp - before.timeStamp < WITHIN_MS &&
	Math.hypot(press.clientX - before.clientX, press.clientY - before.clientY) < NEAR_PX

/** For the buttons of one list: false for a press that was meant for the thing before. */
export function useFirstPress(): (press: Press) => boolean {
	const last = useRef<Press | null>(null)
	return (press) => {
		const { clientX, clientY, timeStamp } = press
		const second = isSecondTap(last.current, press)
		last.current = { clientX, clientY, timeStamp }
		return !second
	}
}
