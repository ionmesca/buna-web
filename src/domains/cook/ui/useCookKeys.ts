// Cook's keys, on the Cook surface only (brief 8.6; never a window listener): → ↓ Space J next,
// ← ↑ K back, T starts the current step's first timer, I opens the ingredients, A asks about the
// step, Esc peels
// one layer. Space belongs to Next even on a focused button (its keyup is eaten too, or the button
// would fire). Other single letters are swallowed, so a room shortcut cannot pull the cook away.
// A handled key goes no further than the surface. Between dishes there are no steps to move through,
// so there every key but Esc is the focused button's own.
import { type KeyboardEvent, type RefObject, useCallback } from "react"
import { cookKeyIntent } from "../rules"

const isField = (el: HTMLElement) =>
	el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName)

const SCROLLS: ReadonlySet<string> = new Set(["ArrowUp", "ArrowDown", " "])

export interface CookKeyHandlers {
	next: () => void
	previous: () => void
	timer: () => void
	ingredients: () => void
	ask: () => void
	escape: () => void
}

export function useCookKeys(
	root: RefObject<HTMLElement | null>,
	/** The steps are on screen, not the pause between two dishes. */
	cooking: boolean,
	on: CookKeyHandlers,
) {
	const onKeyDown = useCallback(
		(event: KeyboardEvent<HTMLElement>) => {
			const target = event.target as HTMLElement
			// Sheets and popovers render in portals; React still bubbles their keys here.
			if (!root.current?.contains(target) || event.defaultPrevented) return
			// The timer whose options are open: Esc closes those, and nothing else.
			if (event.key === "Escape" && target.ariaExpanded === "true") return
			// The ingredients beside the steps, when the focus is on them: up, down and Space scroll them.
			if (SCROLLS.has(event.key) && target.closest("[data-scrolls]")) return
			// Beside the steps, a question has its own keys; Esc still closes it.
			const asking = target.closest("[data-ask]") !== null
			const modified = event.metaKey || event.ctrlKey || event.altKey
			const intent = cookKeyIntent({
				key: event.key,
				inField: !cooking || asking || isField(target),
				onButton: target.tagName === "BUTTON",
				modified,
			})
			if (intent) {
				// Stopped here too: a layer this key opens mounts before the key reaches the document.
				event.preventDefault()
				event.stopPropagation()
				on[intent]()
				return
			}
			if (!modified && !isField(target) && /^[a-z]$/i.test(event.key)) event.preventDefault()
		},
		[root, cooking, on],
	)
	const onKeyUp = useCallback(
		(event: KeyboardEvent<HTMLElement>) => {
			const target = event.target as HTMLElement
			// A sheet's or popover's own buttons keep Space (their keys bubble here through React).
			if (!cooking || !root.current?.contains(target)) return
			if (event.key === " " && !isField(target) && !target.closest("[data-ask]"))
				event.preventDefault()
		},
		[root, cooking],
	)
	return { onKeyDown, onKeyUp }
}
