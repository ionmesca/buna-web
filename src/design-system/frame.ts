// The desktop frame breakpoint (ADR 0014), for primitives that change shape with it: at 700 px and
// wider a sheet is a centred dialog or an anchored popover; below, a bottom drawer. The shell's
// frame (src/shell/frame.ts) reads the same query, so the two cannot disagree.
import { useSyncExternalStore } from "react"

export const DESKTOP_QUERY = "(min-width: 700px)"

function subscribe(onChange: () => void) {
	const query = window.matchMedia(DESKTOP_QUERY)
	query.addEventListener("change", onChange)
	return () => query.removeEventListener("change", onChange)
}

/** True in the desktop frame. */
export function isDesktopFrame(): boolean {
	return typeof window !== "undefined" && window.matchMedia(DESKTOP_QUERY).matches
}

export function useDesktopFrame(): boolean {
	return useSyncExternalStore(subscribe, isDesktopFrame, () => true)
}
