// The keyboard keeps its place when what was pressed is gone.
import { type KeyboardEvent, type RefObject, useLayoutEffect, useRef } from "react"

export const lost = () => !document.activeElement || document.activeElement === document.body

/**
 * A press that changes what stands here (Keep it, It's fine) can take its own button away: the focus then
 * goes to the first thing there is to do in its place, which the same key, still held, does not press.
 * Where nothing is left to do, the element itself has it, if it can (`tabIndex={-1}`). Spread what it
 * returns on that element.
 */
export function useFocusKept<E extends HTMLElement>() {
	const ref = useRef<E>(null)
	const inside = useRef(false)
	useLayoutEffect(() => {
		if (!inside.current || !lost()) return
		const next = ref.current?.querySelector<HTMLElement>("button, a") ?? ref.current
		next?.focus({ preventScroll: true })
	})
	return {
		ref,
		onFocus: () => {
			inside.current = true
		},
		onBlur: () => {
			inside.current = false
		},
		onKeyDown: (event: KeyboardEvent) => {
			if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault()
		},
	}
}

/** What was open from a place in `box` has closed with the focus in it: back to that place. */
export function useFocusBack(box: RefObject<HTMLElement | null>, open: string | null) {
	const before = useRef(open)
	useLayoutEffect(() => {
		const closed = open === null ? before.current : null
		before.current = open
		if (closed && lost())
			box.current
				?.querySelector<HTMLElement>(`[data-opens="${closed}"]`)
				?.focus({ preventScroll: true })
	}, [open, box])
}

/** What had the focus is gone for good: to the thing the page marks `data-next-step`, unless something took it. */
export function toNextStep() {
	if (lost())
		document.querySelector<HTMLElement>("[data-next-step]")?.focus({ preventScroll: true })
}
