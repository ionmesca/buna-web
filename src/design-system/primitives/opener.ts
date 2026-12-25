// The control that a popover or menu opened by its caller (no Base UI trigger) hangs from and gives
// focus back to: the one pressed just before it opened (Safari does not focus a clicked button), else
// the focused element. A press on something that has left the page since (the ground behind the last
// menu) opened nothing.
import { useRef } from "react"

let lastPress: { element: Element; at: number } | null = null
if (typeof document !== "undefined")
	document.addEventListener(
		"pointerdown",
		(event) => {
			const target = event.target instanceof Element ? event.target : null
			const element = target?.closest("button, a, [role='button']") ?? target
			if (element) lastPress = { element, at: performance.now() }
		},
		true,
	)

function opener(): Element | null {
	if (lastPress?.element.isConnected && performance.now() - lastPress.at < 1000)
		return lastPress.element
	const focused = document.activeElement
	return focused && focused !== document.body ? focused : null
}

/** Remembers the opener at the render where a controlled overlay opens. */
export function useOpener(open: boolean | undefined) {
	const element = useRef<Element | null>(null)
	const wasOpen = useRef(false)
	if (open && !wasOpen.current && typeof document !== "undefined") element.current = opener()
	wasOpen.current = Boolean(open)
	return element
}

/** Base UI's `finalFocus` for such an overlay: back to the opener, unless the overlay handed over to
 *  another one, which has focus by now and keeps it. */
export function backTo(pressed: { readonly current: Element | null }) {
	return () => {
		if (document.activeElement?.closest("[data-open]")) return false
		return pressed.current instanceof HTMLElement ? pressed.current : true
	}
}
