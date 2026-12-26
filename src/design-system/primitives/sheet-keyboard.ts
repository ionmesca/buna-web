// iOS scrolls the page to show a field that is tapped, and a sheet's field is over the page, not in it:
// the list behind jumped, and stayed there. So the tap is taken here and the field focused without that
// scroll. A field the sheet focused as it opened is tapped with the focus already in it (iOS brings no
// keyboard for that), so it lets go first. UI SDK's own sheet does this for a field with no focus yet,
// but leaves the caret before the words already there; it finds the field focused and stands aside.
import { type RefObject, useEffect } from "react"

/** The software keyboard is up: it takes more of the window than any browser bar. */
const keyboardUp = () => window.innerHeight - (window.visualViewport?.height ?? 0) > 150

/** A `ref` for a field that comes with the focus in it. Not the autoFocus attribute: its focus() scrolls
 *  the page behind the sheet too. */
export const focusInPlace = (field: HTMLElement | null) => field?.focus({ preventScroll: true })

export function useKeyboardUnderSheet(sheet: RefObject<HTMLElement | null>) {
	useEffect(() => {
		if (!/iP(hone|ad|od)/.test(navigator.platform)) return
		const lift = (event: TouchEvent) => {
			const field = event.target
			const over = sheet.current
			if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) return
			// Not cancelable: the finger was scrolling. Dragging: it was moving the sheet.
			if (!event.cancelable || !over?.contains(field) || over.hasAttribute("data-dragging")) return
			if (field === document.activeElement) {
				// Typing goes on: the tap moves the caret, which is Safari's to do.
				if (keyboardUp()) return
				field.blur()
			}
			event.preventDefault()
			field.focus({ preventScroll: true })
			// Typing carries on after what is there. An address or a number field has no caret to set.
			if (field.selectionStart !== null)
				field.setSelectionRange(field.value.length, field.value.length)
		}
		// On the window, so it is heard before UI SDK's own listener on the document.
		const options = { capture: true, passive: false }
		window.addEventListener("touchend", lift, options)
		return () => window.removeEventListener("touchend", lift, options)
	}, [sheet])
}
