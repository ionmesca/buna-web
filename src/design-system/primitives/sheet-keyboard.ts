// iOS scrolls the page to show a field that is tapped, and a sheet's field is over the page, not in it:
// the list behind jumped, and stayed there. UI SDK takes the tap itself and focuses the field without
// that scroll, but only a field that has no focus yet. One the sheet focused as it opened (iOS brings
// no keyboard for that) is tapped with the focus already in it, so it lets go first. What is not UI
// SDK's sheet (the + panel) does the whole of it here.
import { type RefObject, useEffect } from "react"

/** The software keyboard is up: it takes more of the window than any browser bar. */
const keyboardUp = () => window.innerHeight - (window.visualViewport?.height ?? 0) > 150

export function useKeyboardUnderSheet(
	sheet: RefObject<HTMLElement | null>,
	/** Who focuses the tapped field: UI SDK's sheet, or `own` for a panel that is not one. */
	focus: "sheet" | "own" = "sheet",
) {
	useEffect(() => {
		if (!/iP(hone|ad|od)/.test(navigator.platform)) return
		const lift = (event: TouchEvent) => {
			const field = event.target
			if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) return
			// Not cancelable: the finger was scrolling.
			if (!event.cancelable || !sheet.current?.contains(field)) return
			if (field === document.activeElement && !keyboardUp()) field.blur()
			if (focus === "sheet" || field === document.activeElement) return
			event.preventDefault()
			field.focus({ preventScroll: true })
		}
		// On the window, so it is heard before UI SDK's own listener on the document.
		window.addEventListener("touchend", lift, { capture: true, passive: focus === "sheet" })
		return () => window.removeEventListener("touchend", lift, { capture: true })
	}, [sheet, focus])
}
