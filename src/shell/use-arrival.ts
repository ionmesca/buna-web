// A frame part that arrives and leaves on a CSS transition (the Ask panel, the Reconnecting pill).
// It is drawn while open and until its exit has played; `away` is its far end, drawn for the first
// frame in and the whole way out. Both ways are one transition, so a change of mind turns it round
// from where it is. A part already open at first paint is simply there.
import { type RefObject, useEffect, useLayoutEffect, useState } from "react"

export function useArrival(part: RefObject<HTMLElement | null>, open: boolean) {
	const [drawn, setDrawn] = useState(open)
	const [away, setAway] = useState(!open)
	if (open && !drawn) setDrawn(true)
	useLayoutEffect(() => {
		// Commits the far end, so the way in has somewhere to start from.
		if (open) part.current?.getBoundingClientRect()
		setAway(!open)
	}, [open, part])
	useEffect(() => {
		if (open || !away || !drawn) return
		let live = true
		const moving = part.current?.getAnimations() ?? []
		void Promise.allSettled(moving.map((animation) => animation.finished)).then(() => {
			if (live) setDrawn(false)
		})
		return () => {
			live = false
		}
	}, [open, away, drawn, part])
	return { drawn, away }
}
