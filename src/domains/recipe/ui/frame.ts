// Which frame the Read page is drawn in (ADR 0014): desktop at 700 px and wider. CSS reads the
// same answer through the `desktop:` breakpoint; this is for the few choices CSS cannot make
// (a bottom drawer on the phone, an anchored menu on the desktop).
import { useSyncExternalStore } from "react"

const DESKTOP = "(min-width: 700px)"

function subscribe(onChange: () => void) {
	const query = window.matchMedia(DESKTOP)
	query.addEventListener("change", onChange)
	return () => query.removeEventListener("change", onChange)
}

export function useDesktop(): boolean {
	return useSyncExternalStore(
		subscribe,
		() => window.matchMedia(DESKTOP).matches,
		() => true,
	)
}
