// The composer's field: one line to five, then it scrolls (and only then shows a scrollbar). Measured
// again when the text changes, and when the field's width does, since its lines then break elsewhere.
import { type RefObject, useLayoutEffect } from "react"

const MAX_LINES = 5

function grow(el: HTMLTextAreaElement) {
	const style = getComputedStyle(el)
	const line = Number.parseFloat(style.lineHeight) || 22
	const air = Number.parseFloat(style.paddingTop) + Number.parseFloat(style.paddingBottom)
	const most = line * MAX_LINES + air
	const before = el.style.height && `${el.offsetHeight}px`
	el.style.height = "auto"
	const all = el.scrollHeight
	const next = `${Math.min(all, most)}px`
	// Put the height it had on screen back and commit it, so it moves on from there, also mid-way.
	el.style.height = before || next
	void el.offsetHeight
	el.style.height = next
	el.style.overflowY = all > most ? "auto" : "hidden"
}

export function useAutoGrow(field: RefObject<HTMLTextAreaElement | null>, text: string) {
	// biome-ignore lint/correctness/useExhaustiveDependencies: re-measure whenever the text changes
	useLayoutEffect(() => {
		if (field.current) grow(field.current)
	}, [field, text])
	useLayoutEffect(() => {
		const el = field.current
		if (!el) return
		let width = el.clientWidth
		const observer = new ResizeObserver(() => {
			if (el.clientWidth === width) return
			width = el.clientWidth
			grow(el)
		})
		observer.observe(el)
		return () => observer.disconnect()
	}, [field])
}
