// The control that a popover or menu opened by its caller (no trigger) hangs from and gives
// focus back to: the one pressed just before it opened (Safari does not focus a clicked button), else
// the focused element. A press on something that has left the page since (the ground behind the last
// menu) opened nothing. A row of a menu or a popover goes with it: then the focus goes to what opened that.
import { useRef } from "react"

let lastPress: { element: Element; at: number } | null = null
/** For a control in a menu or a popover, the one that opened it. */
const doors = new WeakMap<Element, Element>()

function seeDoor(element: Element) {
	for (let part = element.parentElement; part; part = part.parentElement) {
		const door = part.id && document.querySelector(`[aria-controls="${CSS.escape(part.id)}"]`)
		if (door) return void doors.set(element, door)
	}
}

if (typeof document !== "undefined")
	document.addEventListener(
		"pointerdown",
		(event) => {
			const target = event.target instanceof Element ? event.target : null
			const element = target?.closest("button, a, [role='button']") ?? target
			if (!element) return
			lastPress = { element, at: performance.now() }
			seeDoor(element)
		},
		true,
	)

function opener(): Element | null {
	if (lastPress?.element.isConnected && performance.now() - lastPress.at < 1000)
		return lastPress.element
	const focused = document.activeElement
	if (!focused || focused === document.body) return null
	seeDoor(focused)
	return focused
}

/** Remembers the opener at the render where a controlled overlay opens. */
export function useOpener(open: boolean | undefined) {
	const element = useRef<Element | null>(null)
	const wasOpen = useRef(false)
	if (open && !wasOpen.current && typeof document !== "undefined") element.current = opener()
	wasOpen.current = Boolean(open)
	return element
}

/** `finalFocus` for such an overlay: back to the opener. One that handed over to another overlay has
 *  lost the focus by then, and UI SDK leaves it where it went. */
export function backTo(pressed: { readonly current: Element | null }) {
	return () => {
		const { current } = pressed
		const back = current && !current.isConnected ? doors.get(current) : current
		return back instanceof HTMLElement ? back : null
	}
}
