// A phone's keyboard covers the page's foot without making the page shorter, and what sticks to the foot
// goes under it. While the phone's Chat room is up, how much is covered is published on the root
// element, so the composer stands on the keyboard and the thread ends above it (native's keyboard safe area).
import { useEffect } from "react"

export const KEYBOARD_INSET = "--keyboard-inset"
const SAFE = "--keyboard-safe-area"
/** Shorter than any keyboard, taller than a browser's own bars coming and going. */
const KEYBOARD = 120

export function useKeyboardInset(on: boolean) {
	useEffect(() => {
		const view = window.visualViewport
		if (!on || !view) return
		const root = document.documentElement.style
		const clear = () => {
			root.removeProperty(KEYBOARD_INSET)
			root.removeProperty(SAFE)
		}
		const measure = () => {
			// A pinch also makes the view smaller; the composer then stays on the page.
			if (view.scale > 1.01 || window.innerHeight - view.height < KEYBOARD) return clear()
			const covered = Math.max(0, window.innerHeight - view.height - view.offsetTop)
			root.setProperty(KEYBOARD_INSET, `${Math.round(covered)}px`)
			// The keyboard stands where the home indicator was.
			root.setProperty(SAFE, "0px")
		}
		measure()
		view.addEventListener("resize", measure)
		view.addEventListener("scroll", measure)
		return () => {
			view.removeEventListener("resize", measure)
			view.removeEventListener("scroll", measure)
			clear()
		}
	}, [on])
}
