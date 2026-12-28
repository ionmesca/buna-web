// iOS scrolls the page to show a field that is tapped. A sheet's field is over the page, not in it: the
// list behind jumped, and stayed there. Chat's composer climbs onto the keyboard by itself: the page went
// up as well, and took the title with it. So the tap is taken here and the field focused without that
// scroll. A field the sheet focused as it opened is tapped with the focus already in it (iOS brings no
// keyboard for that), so it lets go first. UI SDK's own sheet does this for a field with no focus yet,
// but leaves the caret before the words already there; it finds the field focused and stands aside.
import { type RefObject, useEffect } from "react"

/** The software keyboard is up: it takes more of the page than any browser bar. The page's own height, for
 *  at its end Safari makes the window as short as what is on screen. */
const keyboardUp = () =>
	document.documentElement.clientHeight - (window.visualViewport?.height ?? 0) > 150

/** A `ref` for a field that comes with the focus in it. Not the autoFocus attribute: its focus() scrolls
 *  the page behind the sheet too. */
export const focusInPlace = (field: HTMLElement | null) => field?.focus({ preventScroll: true })

/** `over`: what stands over the page with the field in it, or the field itself. */
export function useKeyboardInPlace(over: RefObject<HTMLElement | null>, on = true) {
	useEffect(() => {
		if (!on || !/iP(hone|ad|od)/.test(navigator.platform)) return
		const lift = (event: TouchEvent) => {
			const field = event.target
			const holder = over.current
			if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) return
			// Not cancelable: the finger was scrolling. Dragging: it was moving the sheet.
			if (!event.cancelable || !holder?.contains(field) || holder.hasAttribute("data-dragging"))
				return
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
	}, [over, on])
}
