// iOS scrolls the page to show a field that is tapped, and a sheet's field is over the page, not in it:
// the list behind jumped, and stayed there. UI SDK takes the tap itself and focuses the field without
// that scroll, but only a field that has no focus yet. One the sheet focused as it opened (iOS brings
// no keyboard for that) is tapped with the focus already in it, so it lets go first.
import { type RefObject, useEffect } from "react"

/** The software keyboard is up: it takes more of the window than any browser bar. */
const keyboardUp = () => window.innerHeight - (window.visualViewport?.height ?? 0) > 150

export function useKeyboardUnderSheet(sheet: RefObject<HTMLElement | null>) {
	useEffect(() => {
		if (!/iP(hone|ad|od)/.test(navigator.platform)) return
		const letGo = (event: TouchEvent) => {
			const field = event.target
			if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) return
			if (field !== document.activeElement || !sheet.current?.contains(field)) return
			// Not cancelable: the finger was scrolling.
			if (event.cancelable && !keyboardUp()) field.blur()
		}
		// On the window, so it is heard before UI SDK's own listener on the document.
		window.addEventListener("touchend", letGo, { capture: true, passive: true })
		return () => window.removeEventListener("touchend", letGo, { capture: true })
	}, [sheet])
}
