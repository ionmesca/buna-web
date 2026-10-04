// Edits never vanish without the person saying so. Close, Escape and an outside click ask through
// the CloseGuard the sheet around the editor holds; Back, Forward and any link that leaves the
// review ask through the LeaveGuard the route's blocker holds. Both ask the same "Discard your
// edits?"; Discard then closes, or makes the move the person asked for. Untouched, nothing asks.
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
	onClose(): void
	closeGuard?: CloseGuard
	leaveGuard?: LeaveGuard
}

export function useDiscardGuards({ edited, onClose, closeGuard, leaveGuard }: DiscardGuardOptions) {
	const [asking, setAsking] = useState(false)
	// The move a blocked Back or link asked for; the latest one wins. Discard makes it.
	const leave = useRef<(() => void) | null>(null)

	useEffect(() => {
		if (!closeGuard) return
		closeGuard.current = () => {
			if (edited) setAsking(true)
			return !edited
		}
		return () => {
			closeGuard.current = null
		}
	}, [closeGuard, edited])

	useEffect(() => {
		if (!leaveGuard) return
		leaveGuard.current = {
			dirty: () => edited,
			ask(move) {
				leave.current = move
				setAsking(true)
			},
		}
		return () => {
			leaveGuard.current = null
		}
	}, [leaveGuard, edited])

	return {
		requestClose: () => (edited ? setAsking(true) : onClose()),
		question: {
			open: asking,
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
