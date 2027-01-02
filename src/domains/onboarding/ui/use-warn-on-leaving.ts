import { useEffect } from "react"

/** The browser asks before the tab is closed or loaded again: something said here isn't saved yet. */
export function useWarnOnLeaving(unsaved: boolean) {
	useEffect(() => {
		if (!unsaved) return
		const ask = (event: BeforeUnloadEvent) => event.preventDefault()
		window.addEventListener("beforeunload", ask)
		return () => window.removeEventListener("beforeunload", ask)
	}, [unsaved])
}
