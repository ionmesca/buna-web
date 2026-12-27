// How much of a long grid is drawn: only what is near the screen, like native's lazy grid. A page's
// worth first and a page more as the end comes within reach. The Library on a phone draws one
// screenful before that page, so it is on screen before the cards below it are drawn; a page that
// Back returns to scrolled (a collection) draws its first page whole.
import { startTransition, useEffect, useState } from "react"
import { cn } from "@/design-system/cn"
import { useDesktopFrame } from "@/design-system/frame"
import { afterPaint } from "@/lib/after-paint"
import { LIBRARY_PAGE } from "../data"

/** More than the tallest phone shows, in cards or in rows. */
export const SCREENFUL = 12

/** How far below the screen the next page of cards is drawn: about two screens. */
const AHEAD = "0px 0px 1600px 0px"

/** The element the page scrolls in (the shell's <main> on desktop), or null for the window. */
function scroller(node: HTMLElement): HTMLElement | null {
	for (let at = node.parentElement; at; at = at.parentElement) {
		const { overflowY } = getComputedStyle(at)
		if ((overflowY === "auto" || overflowY === "scroll") && at.scrollHeight > at.clientHeight)
			return at
	}
	return null
}

interface Drawing {
	/** How many to draw. */
	drawn: number
	/** How many places to hold open under them (`Reserved`), until the first page is drawn. */
	reserved: number
	/** Goes on the mark after the last one drawn. */
	end: (node: HTMLElement | null) => void
}

/** How many of `total` to draw. Search and filters still work over every recipe; only drawing
 *  waits. */
export function useDrawn(total: number, screenfulFirst: boolean): Drawing {
	// What scrolls changes with the frame, so the watch starts again.
	const desktop = useDesktopFrame()
	const [drawn, setDrawn] = useState(screenfulFirst && !desktop ? SCREENFUL : LIBRARY_PAGE)
	const [mark, end] = useState<HTMLElement | null>(null)
	const observable = typeof IntersectionObserver !== "undefined"
	// The rest of the first page follows on its own, once the screenful is up, and gives
	// way to a tap.
	useEffect(() => startTransition(() => setDrawn((count) => Math.max(count, LIBRARY_PAGE))), [])
	// biome-ignore lint/correctness/useExhaustiveDependencies: `desktop` chooses the scroller
	useEffect(() => {
		if (!mark || drawn < LIBRARY_PAGE || drawn >= total || !observable) return
		let observer: IntersectionObserver | undefined
		// Once the page is on screen: asking what scrolls any earlier makes the browser lay it out twice.
		const cancel = afterPaint(() => {
			observer = new IntersectionObserver(
				([entry]) => {
					if (entry?.isIntersecting) setDrawn((count) => count + LIBRARY_PAGE)
				},
				{ root: scroller(mark), rootMargin: AHEAD },
			)
			observer.observe(mark)
		})
		return () => {
			cancel()
			observer?.disconnect()
		}
	}, [mark, drawn, total, observable, desktop])
	if (!observable) return { drawn: total, reserved: 0, end }
	return { drawn, reserved: Math.max(0, Math.min(total, LIBRARY_PAGE) - drawn), end }
}

/** The places of the cards still to be drawn, as tall as the tallest card (a title on two lines)
 *  or a row: never shorter than it will be, or a reload could not scroll back to where it was. */
export function Reserved({ count, view }: { count: number; view: "grid" | "list" }) {
	return Array.from({ length: count }, (_, index) => (
		<li
			// biome-ignore lint/suspicious/noArrayIndexKey: empty places, all alike
			key={index}
			aria-hidden
			className={cn(
				view === "list" ? "h-20" : "after:block after:h-19 before:block before:aspect-4/3",
			)}
		/>
	))
}
