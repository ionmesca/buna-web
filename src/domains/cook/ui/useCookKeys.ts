// Cook's keys, on the Cook surface only (brief 8.6; never a window listener): → ↓ Space J next,
// ← ↑ K back, T starts the current step's first timer, I toggles the ingredients sheet, Esc peels
// one layer. Space belongs to Next even on a focused button (its keyup is eaten too, or the button
// would fire). Other single letters are swallowed, so a room shortcut cannot pull the cook away.
// A handled key goes no further than the surface.
import { type KeyboardEvent, type RefObject, useCallback } from "react"
import { cookKeyIntent } from "../rules"

const isField = (el: HTMLElement) =>
	el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName)

export interface CookKeyHandlers {
	next: () => void
	previous: () => void
	timer: () => void
	ingredients: () => void
	escape: () => void
}

export function useCookKeys(root: RefObject<HTMLElement | null>, on: CookKeyHandlers) {
	const onKeyDown = useCallback(
		(event: KeyboardEvent<HTMLElement>) => {
			const target = event.target as HTMLElement
			// Sheets and popovers render in portals; React still bubbles their keys here.
			if (!root.current?.contains(target) || event.defaultPrevented) return
			const modified = event.metaKey || event.ctrlKey || event.altKey
			const intent = cookKeyIntent({
				key: event.key,
				inField: isField(target),
				onButton: target.tagName === "BUTTON",
				modified,
			})
			if (intent) {
				// Stopped here too: a layer this key opens (Stop cooking?) mounts before the key
				// reaches the document, and would otherwise close at once on the same Esc.
				event.preventDefault()
				event.stopPropagation()
				on[intent]()
				return
			}
			if (!modified && !isField(target) && /^[a-z]$/i.test(event.key)) event.preventDefault()
		},
		[root, on],
	)
	const onKeyUp = useCallback(
		(event: KeyboardEvent<HTMLElement>) => {
			const target = event.target as HTMLElement
			// A sheet's or popover's own buttons keep Space (their keys bubble here through React).
			if (!root.current?.contains(target)) return
			if (event.key === " " && !isField(target)) event.preventDefault()
		},
		[root],
	)
	return { onKeyDown, onKeyUp }
}
