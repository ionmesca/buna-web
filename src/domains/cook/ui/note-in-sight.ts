// An iPhone's keyboard covers the page without making it shorter. Safari shows the field that was tapped, but
// not again when the phone is turned while someone types: the note stayed behind the keyboard, at the end of
// a page with no room left to scroll. So after a turn the note is brought over the keyboard here.
import { type RefObject, useEffect } from "react"
import { pinched } from "@/lib/pinch"

/** Shorter than any keyboard, taller than a browser's own bars. */
const KEYBOARD = 120
/** Between the note and what it is kept clear of. */
const AIR = 12
/** A turn changes the size a few times, and Safari then moves the page by itself. */
const SETTLED_MS = 250

/** `scroller`: what fills the screen and scrolls, with the field in it. */
export function useNoteInSight(scroller: RefObject<HTMLElement | null>) {
	useEffect(() => {
		const view = window.visualViewport
		if (!view) return
		const wide = () => document.documentElement.clientWidth
		let width = wide()
		let turned = false
		let settling: ReturnType<typeof setTimeout> | undefined
		const show = () => {
			settling = undefined
			const box = scroller.current
			if (!box || pinched()) return
			const [top, bottom] = [view.offsetTop, view.offsetTop + view.height]
			const covered = box.getBoundingClientRect().bottom - bottom
			const field = document.activeElement
			const typing = field instanceof HTMLTextAreaElement && box.contains(field)
			if (covered < KEYBOARD) {
				// Turned back, the keyboard goes for a moment and comes again.
				turned &&= typing
				if (!box.style.paddingBottom) return
				box.style.paddingBottom = ""
				// Safari leaves a page that got shorter past its own end.
				box.scrollTop = Math.min(box.scrollTop, box.scrollHeight - box.clientHeight)
				return
			}
			if (!turned || !typing) return
			box.style.paddingBottom = `${Math.round(covered)}px`
			const at = field.getBoundingClientRect()
			const under = at.bottom + AIR - bottom
			const over = top + AIR - at.top
			if (under > 0) box.scrollTop += under
			else if (over > 0) box.scrollTop -= over
		}
		const settle = () => {
			clearTimeout(settling)
			settling = setTimeout(show, SETTLED_MS)
		}
		const resized = () => {
			if (wide() !== width) turned = true
			width = wide()
			settle()
		}
		const moved = () => settling && settle()
		view.addEventListener("resize", resized)
		view.addEventListener("scroll", moved)
		return () => {
			clearTimeout(settling)
			view.removeEventListener("resize", resized)
			view.removeEventListener("scroll", moved)
		}
	}, [scroller])
}
