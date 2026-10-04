import { useEffect, useState } from "react"

/** True once `on` has held for `ms`; false again the moment it drops. */
export function useDelayedFlag(on: boolean, ms: number): boolean {
	const [shown, setShown] = useState(false)
	useEffect(() => {
		if (!on) {
			setShown(false)
			return
		}
		const timer = setTimeout(() => setShown(true), ms)
		return () => clearTimeout(timer)
	}, [on, ms])
	return on && shown
}
