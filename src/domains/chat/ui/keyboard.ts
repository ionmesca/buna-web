// A phone's keyboard covers the page's foot without making the page shorter, and what sticks to the foot
// goes under it. While the phone's Chat room is up, how much is covered is published on the root
// element, so the composer stands on the keyboard and the thread ends above it (native's keyboard safe area).
//
// The thread needs room to end above the keyboard. An iPhone gives it by itself: Safari moves what is on
// screen down inside the page, as far as the keyboard is tall. The composer comes down by as much, and the
// title, which sticks to the page's top, follows. Room added to the page as well would be there twice.
import { useEffect } from "react"
import { pinched } from "@/lib/pinch"
import { behindKeyboard, iPhone } from "./place"

export const KEYBOARD_INSET = "--keyboard-inset"
const ROOM = "--keyboard-room"
const TOP = "--keyboard-top"
const SAFE = "--keyboard-safe-area"
const ALL = [KEYBOARD_INSET, ROOM, TOP, SAFE]
/** Shorter than any keyboard, taller than a browser's own bars coming and going. */
const KEYBOARD = 120

export function useKeyboardInset(on: boolean) {
	useEffect(() => {
		const view = window.visualViewport
		if (!on || !view) return
		const root = document.documentElement.style
		const clear = () => {
			for (const name of ALL) root.removeProperty(name)
		}
		const measure = () => {
			// A pinch also makes the view smaller; the composer then stays on the page.
			const under = behindKeyboard() - view.height
			if (pinched() || under < KEYBOARD) return clear()
			const covered = Math.max(0, under - view.offsetTop)
			root.setProperty(KEYBOARD_INSET, `${Math.round(covered)}px`)
			if (iPhone()) root.setProperty(TOP, `${Math.round(view.offsetTop)}px`)
			else root.setProperty(ROOM, `${Math.round(covered)}px`)
			// The keyboard stands where the home indicator was.
			root.setProperty(SAFE, "0px")
		}
		measure()
		view.addEventListener("resize", measure)
		view.addEventListener("scroll", measure)
		return () => {
			view.removeEventListener("resize", measure)
			view.removeEventListener("scroll", measure)
			clear()
		}
	}, [on])
}
