// What the ScrollBar does: where its thumb stands, when it shows, and a drag. Nothing here renders
// React: a scroll moves the thumb by one style. It measures only as it shows, so a page at rest
// costs nothing.

const LEAST = 32 // px: a thumb that can be caught, however long the page
const NEAR = 40 // px from the edge where the mouse calls it
const REST = 900 // ms still before it goes
const SCROLLER = "data-scroller"

/** Pure: the thumb's length and place in a lane, or null when all of the page is in view. */
export function thumbAt(
	page: { all: number; view: number; top: number },
	lane: number,
): { size: number; at: number } | null {
	const over = page.all - page.view
	if (over <= 1 || lane <= LEAST) return null
	const size = Math.max(LEAST, Math.round((lane * page.view) / page.all))
	// A page pulled past its end (rubber band) keeps the thumb in its lane.
	const share = Math.min(1, Math.max(0, page.top / over))
	return { size, at: (lane - size) * share }
}

export function attachScrollBar(scroller: HTMLElement, lane: HTMLElement, thumb: HTMLElement) {
	let rest = 0
	let frame = 0
	let held = false // the mouse is on the thumb, or drags it
	let drag: { y: number; top: number; ratio: number } | null = null

	const place = () => {
		frame = 0
		const { scrollHeight: all, clientHeight: view, scrollTop: top } = scroller
		lane.style.setProperty("--scroll-bar-view", `${view}px`)
		const next = thumbAt({ all, view, top }, lane.clientHeight)
		lane.toggleAttribute("data-shown", next !== null)
		if (!next) return
		thumb.style.height = `${next.size}px`
		thumb.style.transform = `translateY(${next.at}px)`
	}
	const hide = () => lane.removeAttribute("data-shown")
	const show = () => {
		if (!frame) frame = requestAnimationFrame(place)
		clearTimeout(rest)
		if (!held) rest = window.setTimeout(hide, REST)
	}
	const near = (event: PointerEvent) => {
		if (event.pointerType !== "mouse" || event.buttons !== 0) return
		// A scroller inside this one calls its own bar.
		if ((event.target as Element).closest(`[${SCROLLER}]`) !== scroller) return
		if (scroller.getBoundingClientRect().right - event.clientX <= NEAR) show()
	}
	const hold = () => {
		held = true
		show()
	}
	const letGo = () => {
		if (drag) return
		held = false
		show()
	}
	const down = (event: PointerEvent) => {
		if (event.button !== 0) return
		// The press is the bar's alone: it takes no focus and selects no words.
		event.preventDefault()
		thumb.setPointerCapture(event.pointerId)
		const run = lane.clientHeight - thumb.offsetHeight
		const over = scroller.scrollHeight - scroller.clientHeight
		drag = { y: event.clientY, top: scroller.scrollTop, ratio: run > 0 ? over / run : 0 }
		lane.setAttribute("data-dragging", "")
	}
	const move = (event: PointerEvent) => {
		if (drag) scroller.scrollTop = drag.top + (event.clientY - drag.y) * drag.ratio
	}
	const up = () => {
		if (!drag) return
		drag = null
		lane.removeAttribute("data-dragging")
		if (!thumb.matches(":hover")) letGo()
	}

	scroller.setAttribute(SCROLLER, "")
	const on = new AbortController()
	const { signal } = on
	scroller.addEventListener("scroll", show, { passive: true, signal })
	scroller.addEventListener("pointermove", near, { passive: true, signal })
	thumb.addEventListener("pointerenter", hold, { signal })
	thumb.addEventListener("pointerleave", letGo, { signal })
	thumb.addEventListener("pointerdown", down, { signal })
	thumb.addEventListener("pointermove", move, { signal })
	thumb.addEventListener("lostpointercapture", up, { signal })
	return () => {
		on.abort()
		clearTimeout(rest)
		cancelAnimationFrame(frame)
		scroller.removeAttribute(SCROLLER)
	}
}
