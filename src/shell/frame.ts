// Which frame the window gets (ADR 0014): desktop at 700 px and wider (compact type), mobile below
// (comfortable type, native sizes). The root element carries both, so CSS, the shortcut listener and
// the route motion read one answer.
import { useEffect, useSyncExternalStore } from "react"
import { DESKTOP_QUERY as DESKTOP } from "@/design-system/frame"
import { applyDensity } from "@/design-system/theme"

export type Frame = "desktop" | "mobile"

function subscribe(onChange: () => void) {
	const query = window.matchMedia(DESKTOP)
	query.addEventListener("change", onChange)
	return () => query.removeEventListener("change", onChange)
}

export const currentFrame = (): Frame =>
	typeof window !== "undefined" && window.matchMedia(DESKTOP).matches ? "desktop" : "mobile"

/** The live frame; also marks `<html data-frame data-density>` while mounted. */
export function useFrame(): Frame {
	const frame = useSyncExternalStore(subscribe, currentFrame, () => "desktop" as Frame)
	useEffect(() => {
		document.documentElement.dataset.frame = frame
		applyDensity(frame === "desktop" ? "compact" : "comfortable")
	}, [frame])
	return frame
}
