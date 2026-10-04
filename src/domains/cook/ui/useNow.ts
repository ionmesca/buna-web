// The clock for what is on screen: re-renders exactly when a running timer's digits change (each
// timer ticks on its own second, from its own end), and not at all while nothing runs.
import { useEffect, useState } from "react"
import { useBackend } from "@/backend"

export function useNow(ends: readonly number[]): number {
	const { clock } = useBackend()
	const [now, setNow] = useState(() => clock.now())
	const key = ends.join(",")
	// biome-ignore lint/correctness/useExhaustiveDependencies: the end times are identified by key
	useEffect(() => {
		let cancel = () => {}
		const tick = () => {
			const at = clock.now()
			setNow(at)
			const left = ends.filter((end) => end > at).map((end) => (end - at) % 1000 || 1000)
			if (left.length) cancel = clock.after(Math.min(...left) + 1, tick)
		}
		tick()
		return () => cancel()
	}, [key, clock])
	return now
}
