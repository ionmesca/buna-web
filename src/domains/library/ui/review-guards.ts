// What a person typed never vanishes without the person saying so. Close, Escape and an outside click ask through
// the CloseGuard the sheet around the editor holds; Back, Forward and any link that leaves the
// review ask through the LeaveGuard the route's blocker holds. Both ask the same "Discard
// changes?"; Discard then closes, or makes the move the person asked for. Untouched, nothing asks.
// The import review and a recipe told as text (ImportSheet) use it.
import { type RefObject, useEffect, useRef, useState } from "react"

/** Asked before the sheet around the editor closes: false while the discard question is up. */
export type CloseGuard = RefObject<(() => boolean) | null>

/**
 * Held by the route's blocker (review-blocker.ts): whether leaving now would lose edits, and the
 * question to ask when it would. The blocker never waits on the person: it stays put and hands
 * `ask` the move to make if they discard.
 */
export type LeaveGuard = RefObject<{ dirty(): boolean; ask(leave: () => void): void } | null>

export interface DiscardGuardOptions {
	edited: boolean
	/** It is being saved and can't be taken back: nothing to ask, and nowhere to go until it answers. */
	busy?: boolean
	onClose(): void
	closeGuard?: CloseGuard
	leaveGuard?: LeaveGuard
}

export function useDiscardGuards(options: DiscardGuardOptions) {
	const { edited, busy = false, onClose, closeGuard, leaveGuard } = options
	const [asking, setAsking] = useState(false)
	// The move a blocked Back or link asked for; the latest one wins. Discard makes it.
	const leave = useRef<(() => void) | null>(null)

	useEffect(() => {
		if (!closeGuard) return
		closeGuard.current = () => {
			if (edited && !busy) setAsking(true)
			return !edited && !busy
		}
		return () => {
			closeGuard.current = null
		}
	}, [closeGuard, edited, busy])

	useEffect(() => {
		if (!leaveGuard) return
		leaveGuard.current = {
			dirty: () => edited || busy,
			ask(move) {
				if (busy) return
				leave.current = move
				setAsking(true)
			},
		}
		return () => {
			leaveGuard.current = null
		}
	}, [leaveGuard, edited, busy])

	return {
		requestClose() {
			if (busy) return
			if (edited) setAsking(true)
			else onClose()
		},
		question: {
			open: asking && !busy,
			onOpenChange(open: boolean) {
				setAsking(open)
				if (!open) leave.current = null
			},
			// Confirming runs before the dialog reports itself closed, so the asked-for move survives.
			onConfirm() {
				const move = leave.current
				leave.current = null
				if (move) move()
				else onClose()
			},
		},
	}
}
