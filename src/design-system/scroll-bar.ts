// What the ScrollBar does: where its thumb stands, when it shows, and a drag. Nothing here renders
// React: a scroll moves the thumb by one style. It measures only while it shows, so a page at
// rest costs nothing.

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

/** What is right of a page's own bar: a pane beside its list has the edge, and a bar, to itself.
 * A page put away (inert, as a kept screen is) is not beside anything. */
const PANE = "[data-slot=detail]:not([inert] *)"
const overflows = (el: Element) => el.scrollHeight - el.clientHeight > 1

/** The scroller the mouse is over: the nearest one with something to scroll. */
function scrollerAt(target: Element): Element | null {
	let found = target.closest(`[${SCROLLER}]`)
	while (found && !overflows(found)) found = found.parentElement?.closest(`[${SCROLLER}]`) ?? null
	return found
}

/** The wheel's way in px (some mice count in lines or pages). */
const pixels = (event: WheelEvent, page: number) =>
	event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? page : 1)

const standing = (scroller: HTMLElement, lane: HTMLElement) => {
	const { scrollHeight: all, clientHeight: view, scrollTop: top } = scroller
	return thumbAt({ all, view, top }, lane.clientHeight)
}

/** The thumb in hand: a drag, and the wheel while the mouse is on it. */
function grab(
	scroller: HTMLElement,
	lane: HTMLElement,
	thumb: HTMLElement,
	letGo: () => void,
	signal: AbortSignal,
) {
	let drag: { y: number; at: number } | null = null
	const down = (event: PointerEvent) => {
		const start = standing(scroller, lane)
		if (event.button !== 0 || !start) return
		// The press is the bar's alone: it takes no focus and selects no words.
		event.preventDefault()
		thumb.setPointerCapture(event.pointerId)
		drag = { y: event.clientY, at: start.at }
		lane.setAttribute("data-dragging", "")
	}
	const move = (event: PointerEvent) => {
		const thumbNow = drag && standing(scroller, lane)
		if (!drag || !thumbNow) return
		const share = (drag.at + event.clientY - drag.y) / (lane.clientHeight - thumbNow.size)
		scroller.scrollTop = share * (scroller.scrollHeight - scroller.clientHeight)
	}
	const up = () => {
		if (!drag) return
		drag = null
		lane.removeAttribute("data-dragging")
		if (!thumb.matches(":hover")) letGo()
	}
	// The thumb stands beside the page, not in it: a wheel over it still turns the page.
	const wheel = (event: WheelEvent) => {
		if (event.ctrlKey) return
		event.preventDefault()
		scroller.scrollTop += pixels(event, scroller.clientHeight)
	}
	thumb.addEventListener("pointerdown", down, { signal })
	thumb.addEventListener("pointermove", move, { signal })
	thumb.addEventListener("lostpointercapture", up, { signal })
	thumb.addEventListener("wheel", wheel, { passive: false, signal })
}

export function attachScrollBar(scroller: HTMLElement, lane: HTMLElement, thumb: HTMLElement) {
	let rest = 0
	let frame = 0
	let held = false // the mouse is on the thumb, or drags it

	/** How far in from the scroller's end edge its bar stands. */
	const inset = () => {
		const pane = scroller.querySelector(PANE)
		if (!pane) return 0
		return scroller.getBoundingClientRect().right - pane.getBoundingClientRect().left
	}
	const hide = () => {
		held = false
		lane.removeAttribute("data-shown")
		// The next frame is already asked for, and would show it again.
		cancelAnimationFrame(frame)
		frame = 0
	}
	// While it shows it follows the page every frame: a list that grows, a page that is swapped.
	const place = () => {
		lane.style.setProperty("--scroll-bar-view", `${scroller.clientHeight}px`)
		lane.style.setProperty("--scroll-bar-inset", `${inset()}px`)
		const next = standing(scroller, lane)
		if (!next) hide()
		else {
			lane.setAttribute("data-shown", "")
			thumb.style.height = `${next.size}px`
			thumb.style.transform = `translateY(${next.at}px)`
		}
	}
	const follow = () => {
		place()
		frame = lane.hasAttribute("data-shown") ? requestAnimationFrame(follow) : 0
	}
	const show = () => {
		if (!frame) frame = requestAnimationFrame(follow)
		clearTimeout(rest)
		if (!held) rest = window.setTimeout(hide, REST)
	}
	const near = (event: PointerEvent) => {
		if (event.pointerType !== "mouse" || event.buttons !== 0) return
		const target = event.target as Element
		// A bar inside this page belongs to the scroller beside it.
		if (target.closest(".scroll-bar") || scrollerAt(target) !== scroller) return
		const gap = scroller.getBoundingClientRect().right - inset() - event.clientX
		if (gap >= 0 && gap <= NEAR) show()
	}
	const hold = () => {
		held = true
		show()
	}
	const letGo = () => {
		if (lane.hasAttribute("data-dragging")) return
		held = false
		show()
	}
	scroller.setAttribute(SCROLLER, "")
	const on = new AbortController()
	const { signal } = on
	scroller.addEventListener("scroll", show, { passive: true, signal })
	scroller.addEventListener("pointermove", near, { passive: true, signal })
	thumb.addEventListener("pointerenter", hold, { signal })
	thumb.addEventListener("pointerleave", letGo, { signal })
	grab(scroller, lane, thumb, letGo, signal)
	return () => {
		on.abort()
		clearTimeout(rest)
		cancelAnimationFrame(frame)
		scroller.removeAttribute(SCROLLER)
	}
}
