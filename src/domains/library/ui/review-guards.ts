// Edits never vanish without the person saying so. Close, Escape and an outside click ask through
// the CloseGuard the sheet around the editor holds; Back, Forward and any link that leaves the
// review ask through the LeaveGuard the route's blocker holds. Both ask the same "Discard your
// edits?"; untouched, nothing asks.
import { type RefObject, useEffect, useRef, useState } from "react"

/** Asked before the sheet around the editor closes: false while the discard question is up. */
export type CloseGuard = RefObject<(() => boolean) | null>

/**
 * Asked before the route leaves the review (Back, a link elsewhere): resolves true when leaving
 * loses nothing or the person chose to discard, false when they kept editing.
 */
export type LeaveGuard = RefObject<(() => Promise<boolean>) | null>

export interface DiscardGuardOptions {
	edited: boolean
	onClose(): void
	closeGuard?: CloseGuard
	leaveGuard?: LeaveGuard
}

export function useDiscardGuards({ edited, onClose, closeGuard, leaveGuard }: DiscardGuardOptions) {
	const [asking, setAsking] = useState(false)
	// A leave waiting on the answer; settled once, by Discard (true) or by keeping on (false).
	const leaving = useRef<((leave: boolean) => void) | null>(null)
	const settle = (leave: boolean) => {
		const resolve = leaving.current
		leaving.current = null
		resolve?.(leave)
	}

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
		leaveGuard.current = () => {
			if (!edited) return Promise.resolve(true)
			// A second Back while the question is up replaces the first; the first stays put.
			leaving.current?.(false)
			setAsking(true)
			return new Promise<boolean>((resolve) => {
				leaving.current = resolve
			})
		}
		return () => {
			leaveGuard.current = null
		}
	}, [leaveGuard, edited])

	// Gone (saved, or the page moved on): nothing is left to hold a leave for.
	useEffect(
		() => () => {
			leaving.current?.(true)
			leaving.current = null
		},
		[],
	)

	return {
		requestClose: () => (edited ? setAsking(true) : onClose()),
		question: {
			open: asking,
			onOpenChange(open: boolean) {
				setAsking(open)
				if (!open) settle(false)
			},
			// Confirming runs before the dialog reports itself closed, so a waiting leave goes ahead.
			onConfirm() {
				if (leaving.current) settle(true)
				else onClose()
			},
		},
	}
}
