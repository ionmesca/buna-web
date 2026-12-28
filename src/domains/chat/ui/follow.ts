// The scroll of a thread. While the reader is at the end it follows: a new message or a longer reply
// glides up to it (native scrollToBottom, .snappy 0.2), and a taller composer holds it. The first
// move up lets go at once, so a reply that streams never pulls a reader back; coming down to the end
// takes hold again. The phone room scrolls the page; the panel and the desktop room scroll the thread.
import {
	type RefObject,
	type UIEvent,
	useCallback,
	useEffect,
	useLayoutEffect,
	useMemo,
	useRef,
	useState,
} from "react"
import { prefersReducedMotion } from "@/design-system/motion"
import type { ChatRow } from "../rows"
import { behindKeyboard, iPhone, type Place, placeOf } from "./place"

/** Coming down, this close to the end takes hold of it again. */
const NEAR = 80
/** This far from the end, the way back shows. */
const FAR = 240
/** The glide's time constant: most of the way in about 150 ms, whatever the distance. */
const GLIDE_MS = 55

/** A thread's scroller and where it stands. */
interface Target {
	el: HTMLElement
	place(): Place
}

const distance = ({ place }: Target) => {
	const { top, end } = place()
	return end - top
}

/** Travels to the end a share at a time, wherever the end moves meanwhile. `moved` runs after
 *  every step, `holds` says whether to go on, `arrived` runs once there is nothing left. */
function createGlide(moved: (to: Target) => void, holds: () => boolean, arrived: () => void) {
	let frame = 0
	const stop = () => {
		cancelAnimationFrame(frame)
		frame = 0
	}
	const start = (to: Target) => {
		if (frame) return
		let then = performance.now()
		const step = (now: number) => {
			const { top, end } = to.place()
			const left = end - top
			if (!holds() || left < 1) {
				stop()
				if (holds()) arrived()
				return
			}
			const share = 1 - Math.exp(-Math.max(now - then, 1) / GLIDE_MS)
			then = now
			to.el.scrollTop = top + Math.max(1, left * share)
			moved(to)
			frame = requestAnimationFrame(step)
		}
		frame = requestAnimationFrame(step)
	}
	return { start, stop, running: () => frame !== 0 }
}

/** Where a scroller was last seen, and whether the reader has moved up from there. `drifts` says that it moves
 *  up by itself too, as an iPhone's page does: the keyboard goes, or Safari says where it was a moment ago. */
function createSight(holds: () => boolean, drifts: boolean, onAway: (away: boolean) => void) {
	const seen = { top: 0, height: 0, all: 0 }
	let away = false
	let touched = !drifts
	return {
		seen,
		note: ({ el, place }: Target) => {
			const { top, shown, end } = place()
			seen.top = top
			seen.height = shown
			seen.all = el.scrollHeight
			const next = !holds() && end - top > FAR
			if (next === away) return
			away = next
			onAway(next)
		},
		/** The reader moved up. Contents that got shorter (a font arriving) move the scroll up as well. A page
		 *  that drifts goes no further than a keyboard is tall: beyond a window's height it was the reader, by
		 *  a tap on the clock or by VoiceOver, where no finger drags. */
		leaving: ({ el, place }: Target) => {
			const { top, end } = place()
			const reader = touched || end - top > behindKeyboard()
			return reader && top < seen.top && el.scrollHeight >= seen.all
		},
		/** A finger went over the page. */
		dragged: () => {
			touched = true
		},
		atEnd: () => {
			touched = !drifts
		},
	}
}

/** Keeps one scroller at its end. Plain DOM; the hook below binds it to a thread. */
function createFollower(
	target: () => Target | null,
	drifts: boolean,
	onAway: (away: boolean) => void,
) {
	let held = true
	const { seen, note, leaving, dragged, atEnd } = createSight(() => held, drifts, onAway)
	const hold = () => {
		held = true
		atEnd()
	}
	const land = () => {
		const to = target()
		if (!to) return
		travel.stop()
		// Exactly there: an iPhone's page goes past its end when asked to, and Safari's bars get lost.
		to.el.scrollTop = to.place().end
		note(to)
	}
	const travel = createGlide(note, () => held, land)
	const glide = () => {
		const to = target()
		if (!to) return
		if (prefersReducedMotion()) return land()
		const { top, shown, end } = to.place()
		// From far above, only the last screenful is travelled.
		if (end - top > shown) to.el.scrollTop = end - shown
		note(to)
		travel.start(to)
	}
	return {
		rest: travel.stop,
		dragged,
		/** The rows changed. */
		grew: (animate: boolean) => {
			const to = target()
			// The event saying so may still be on its way.
			if (to && leaving(to)) held = false
			if (held) (animate ? glide : land)()
		},
		/** The scroller or its contents changed size: hold the end, unless a glide is on its way. */
		resized: () => {
			const to = target()
			if (!to) return
			if (!held && distance(to) <= 1) hold()
			if (held && !travel.running()) land()
			else note(to)
		},
		scrolled: () => {
			const to = target()
			if (!to) return
			const { top, shown, end } = to.place()
			// Chrome reports a scroll when the scroller shrinks, before the observer runs: that is the
			// composer growing, not the reader leaving the end. An iPhone's keyboard does the same.
			if (seen.height !== 0 && shown !== seen.height) {
				seen.height = shown
				return
			}
			const left = end - top
			if (left <= 1 || (top > seen.top && left <= NEAR)) hold()
			else if (leaving(to)) held = false
			note(to)
		},
		/** Go to the end and stay there: the person sent something, or asked for the newest. */
		toEnd: () => {
			hold()
			glide()
		},
		/** The reader opened something here: leave the page where it is. */
		letGo: () => {
			held = false
		},
	}
}

export interface Follow {
	scroller: RefObject<HTMLDivElement | null>
	content: RefObject<HTMLOListElement | null>
	onScroll(event: UIEvent<HTMLDivElement>): void
	/** The newest message is well below what is on screen. */
	away: boolean
	toEnd(): void
	letGo(): void
	/** A row grew without the rows changing. */
	grew(): void
	/** False until the first rows are drawn: those are history and make no entrance. */
	started: RefObject<boolean>
}

/** The messages sent from this page and not saved yet; one that failed stays among them. */
const unsaved = (rows: readonly ChatRow[]) =>
	rows.flatMap((row) => (row.kind === "user" && row.pending ? [row.key] : []))

export function useFollowEnd(rows: ChatRow[], scroll: "self" | "page", arriving: boolean): Follow {
	const scroller = useRef<HTMLDivElement>(null)
	const content = useRef<HTMLOListElement>(null)
	const started = useRef(arriving)
	const sent = useRef(new Set<string>())
	const [away, setAway] = useState(false)
	const drifts = scroll === "page" && iPhone()
	const follower = useMemo(
		() =>
			createFollower(
				() => {
					const el = scroll === "page" ? document.scrollingElement : scroller.current
					if (!(el instanceof HTMLElement)) return null
					return { el, place: () => placeOf(el, content.current) }
				},
				drifts,
				setAway,
			),
		[scroll, drifts],
	)
	useLayoutEffect(() => {
		const fresh = unsaved(rows).filter((key) => !sent.current.has(key))
		for (const key of fresh) sent.current.add(key)
		if (started.current && fresh.length > 0) follower.toEnd()
		else follower.grew(started.current)
		if (rows.length > 0) started.current = true
	}, [rows, follower])
	useEffect(() => {
		// On an iPhone the keyboard, and what moves over it, are the view's; the page may stay as it is.
		const view = drifts ? window.visualViewport : null
		if (scroll === "page") window.addEventListener("scroll", follower.scrolled, { passive: true })
		view?.addEventListener("scroll", follower.scrolled)
		view?.addEventListener("resize", follower.resized)
		if (view) window.addEventListener("touchmove", follower.dragged, { passive: true })
		const observer = new ResizeObserver(follower.resized)
		for (const el of [scroll === "page" ? document.body : scroller.current, content.current])
			if (el) observer.observe(el)
		return () => {
			window.removeEventListener("scroll", follower.scrolled)
			view?.removeEventListener("scroll", follower.scrolled)
			view?.removeEventListener("resize", follower.resized)
			window.removeEventListener("touchmove", follower.dragged)
			observer.disconnect()
			follower.rest()
		}
	}, [scroll, drifts, follower])
	const onScroll = useCallback(() => {
		if (scroll === "self") follower.scrolled()
	}, [scroll, follower])
	return {
		scroller,
		content,
		onScroll,
		away,
		toEnd: follower.toEnd,
		letGo: follower.letGo,
		grew: useCallback(() => follower.grew(true), [follower]),
		started,
	}
}
