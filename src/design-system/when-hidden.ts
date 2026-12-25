// What an overlay does when the screen it is on is hidden, not unmounted (a kept screen,
// shell/kept.tsx). React pauses a hidden screen's effects, so an exit cannot play there: whatever is
// open goes unseen, and the screen comes back with nothing over it.
import { useLayoutEffect, useRef, useState } from "react"

/**
 * A screen kept between visits (shell/kept.tsx) is hidden with whatever is open on it. For a menu,
 * sheet or confirm whose owner holds its open state: it closes as the screen goes, so a return finds
 * it closed, as on a screen drawn anew. `setOpen` must be a state setter (stable); `null` closes one
 * whose state is what it shows.
 */
export function useClosedWhenHidden(setOpen: (closed: false) => void): void
export function useClosedWhenHidden(setOpen: (closed: null) => void, closed: null): void
export function useClosedWhenHidden(
	setOpen: ((closed: false) => void) | ((closed: null) => void),
	closed: false | null = false,
): void {
	useLayoutEffect(
		() => () => (setOpen as (closed: false | null) => void)(closed),
		[setOpen, closed],
	)
}

/** A key for an overlay's root: a new one when its screen is hidden with it open. Drawn anew, it
 *  comes back closed, where one that was closed unseen would be seen leaving. */
export function useFreshWhenHidden(open: boolean | undefined): number {
	const [turn, setTurn] = useState(0)
	const now = useRef(open)
	useLayoutEffect(() => {
		now.current = open
	})
	useLayoutEffect(
		() => () => {
			if (now.current) setTurn((n) => n + 1)
		},
		[],
	)
	return turn
}

/** True while the screen around this is hidden (kept.tsx), and until it is back. */
export function useAway(): boolean {
	const [away, setAway] = useState(false)
	useLayoutEffect(() => {
		setAway(false)
		return () => setAway(true)
	}, [])
	return away
}

interface OwnRoot<Details extends { cancel(): void }> {
	open?: boolean | undefined
	defaultOpen?: boolean | undefined
	onOpenChange?: ((open: boolean, details: Details) => void) | undefined
}

/** For a primitive's root that opens from its own trigger: the open state its caller left to it, so
 *  that it closes with a screen that is hidden. A root its caller controls passes through. */
export function useOwnOpen<Details extends { cancel(): void }>({
	open,
	defaultOpen = false,
	onOpenChange,
}: OwnRoot<Details>): Pick<OwnRoot<Details>, "open" | "onOpenChange"> {
	const [own, setOwn] = useState(defaultOpen)
	useClosedWhenHidden(setOwn)
	if (open !== undefined) return { open, onOpenChange }
	return {
		open: own,
		onOpenChange: (next, details) => {
			let refused = false
			const cancel = () => {
				refused = true
				details.cancel()
			}
			onOpenChange?.(next, { ...details, cancel })
			if (!refused) setOwn(next)
		},
	}
}
