// Where a thread's scroller stands. A box and a page say it themselves, but not a page on an iPhone while the
// keyboard is up: the keyboard covers the page without making it shorter, and Safari moves what is on
// screen inside it, up to the keyboard's height, before the page itself scrolls. So there the place is what
// is on screen, and the end is where the last message stands right over the composer.
import { pinched } from "@/lib/pinch"

export const iPhone = () => /iP(hone|ad|od)/.test(navigator.platform)

/** How tall the page is behind the keyboard. At the page's end Safari says so of the page alone: the window
 *  is then as short as what is on screen. */
export const behindKeyboard = () =>
	iPhone() ? document.documentElement.clientHeight : window.innerHeight

export interface Place {
	top: number
	/** How much of the thread is on screen. */
	shown: number
	/** Where `top` is at the end of the thread. */
	end: number
}

/** `last` ends with the newest message. */
export function placeOf(scroller: HTMLElement, last: HTMLElement | null): Place {
	const view = window.visualViewport
	const composer = document.querySelector<HTMLElement>("[data-chat-dock]")
	const { scrollTop: top, clientHeight: shown, scrollHeight } = scroller
	const page = scroller === document.scrollingElement
	// A pinch makes the view smaller too: the page is then read as it stands.
	if (!page || !view || !last || !composer || pinched() || !iPhone())
		return { top, shown, end: scrollHeight - shown }
	const foot = last.getBoundingClientRect().bottom + top + composer.offsetHeight
	return {
		top: view.pageTop,
		shown: view.height,
		end: Math.max(0, Math.round(foot - view.height)),
	}
}
