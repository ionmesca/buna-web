// Shared draw-on clock for the art components: false on the first paint, true one frame later,
// so a CSS transition on stroke-dashoffset has a committed start to run from.
import { useEffect, useState } from "react"

/** True once the start state has painted. Starts (and stays) true when `enabled` is false. */
export function useDrawOn(enabled: boolean): boolean {
	const [drawn, setDrawn] = useState(!enabled)
	useEffect(() => {
		if (!enabled) return
		let second = 0
		const first = requestAnimationFrame(() => {
			second = requestAnimationFrame(() => setDrawn(true))
		})
		return () => {
			cancelAnimationFrame(first)
			cancelAnimationFrame(second)
		}
	}, [enabled])
	return drawn
}
