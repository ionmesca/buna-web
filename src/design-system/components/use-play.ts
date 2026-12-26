// Plays something once. A room that is hidden and shown again (shell/kept.tsx) runs its effects
// again: what has already played is not played a second time, it stands at rest.
import { useLayoutEffect, useRef } from "react"

/** Runs `start` before the paint that first has `active`, and stops what it started afterwards.
 *  `again`: a loop, which goes on whenever it is back. Memoize `start`. */
export function usePlay(start: () => readonly Animation[], active: boolean, again = false): void {
	const played = useRef(false)
	useLayoutEffect(() => {
		if (!active || (played.current && !again)) return
		const playing = start()
		return () => {
			for (const animation of playing) {
				// Development runs every effect twice at once: the first run has not played yet.
				if (Number(animation.currentTime) > 0) played.current = true
				animation.cancel()
			}
		}
	}, [start, active, again])
}
