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

/** Coming down, this close to the end takes hold of it again. */
const NEAR = 80
/** This far from the end, the way back shows. */
const FAR = 240
/** The glide's time constant: most of the way in about 150 ms, whatever the distance. */
const GLIDE_MS = 55

const distance = (el: HTMLElement) => el.scrollHeight - el.scrollTop - el.clientHeight

/** Travels to the end a share at a time, wherever the end moves meanwhile. `moved` runs after
 *  every step, `holds` says whether to go on, `arrived` runs once there is nothing left. */
function createGlide(moved: (el: HTMLElement) => void, holds: () => boolean, arrived: () => void) {
	let frame = 0
	const stop = () => {
		cancelAnimationFrame(frame)
		frame = 0
	}
	const start = (el: HTMLElement) => {
		if (frame) return
		let then = performance.now()
		const step = (now: number) => {
			const left = distance(el)
			if (!holds() || left < 1) {
				stop()
				if (holds()) arrived()
				return
			}
			const share = 1 - Math.exp(-Math.max(now - then, 1) / GLIDE_MS)
			then = now
			el.scrollTop += Math.max(1, left * share)
			moved(el)
			frame = requestAnimationFrame(step)
		}
		frame = requestAnimationFrame(step)
	}
	return { start, stop, running: () => frame !== 0 }
}

/** Keeps one scroller at its end. Plain DOM; the hook below binds it to a thread. */
function createFollower(target: () => HTMLElement | null, onAway: (away: boolean) => void) {
	let held = true
	let away = false
	const seen = { top: 0, height: 0, all: 0 }

	const note = (el: HTMLElement) => {
		seen.top = el.scrollTop
		seen.height = el.clientHeight
		seen.all = el.scrollHeight
		const next = !held && distance(el) > FAR
		if (next === away) return
		away = next
		onAway(next)
	}
	/** The reader moved up. Contents that got shorter (a font arriving) move the scroll up as well. */
	const leaving = (el: HTMLElement) => el.scrollTop < seen.top && el.scrollHeight >= seen.all
	const land = () => {
		const el = target()
		if (!el) return
		travel.stop()
		el.scrollTop = el.scrollHeight
		note(el)
	}
	const travel = createGlide(note, () => held, land)
	const glide = () => {
		const el = target()
		if (!el) return
		if (prefersReducedMotion()) return land()
		// From far above, only the last screenful is travelled.
		if (distance(el) > el.clientHeight) el.scrollTop = el.scrollHeight - 2 * el.clientHeight
		note(el)
		travel.start(el)
	}
	return {
		rest: travel.stop,
		/** The rows changed. */
		grew: (animate: boolean) => {
			const el = target()
			// The event saying so may still be on its way.
			if (el && leaving(el)) held = false
			if (held) (animate ? glide : land)()
		},
		/** The scroller or its contents changed size: hold the end, unless a glide is on its way. */
		resized: () => {
			const el = target()
			if (!el) return
			if (!held && distance(el) <= 1) held = true
			if (held && !travel.running()) land()
			else note(el)
		},
		scrolled: () => {
			const el = target()
			if (!el) return
			// Chrome reports a scroll when the scroller shrinks, before the observer runs: that is the
			// composer growing, not the reader leaving the end.
			if (seen.height !== 0 && el.clientHeight !== seen.height) {
				seen.height = el.clientHeight
				return
			}
			const left = distance(el)
			if (left <= 1 || (el.scrollTop > seen.top && left <= NEAR)) held = true
			else if (leaving(el)) held = false
			note(el)
		},
		/** Go to the end and stay there: the person sent something, or asked for the newest. */
		toEnd: () => {
			held = true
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
	const follower = useMemo(
		() =>
			createFollower(
				() =>
					scroll === "page" ? (document.scrollingElement as HTMLElement | null) : scroller.current,
				setAway,
			),
		[scroll],
	)
	useLayoutEffect(() => {
		const fresh = unsaved(rows).filter((key) => !sent.current.has(key))
		for (const key of fresh) sent.current.add(key)
		if (started.current && fresh.length > 0) follower.toEnd()
		else follower.grew(started.current)
		if (rows.length > 0) started.current = true
	}, [rows, follower])
	useEffect(() => {
		if (scroll === "page") window.addEventListener("scroll", follower.scrolled, { passive: true })
		const observer = new ResizeObserver(follower.resized)
		for (const el of [scroll === "page" ? document.body : scroller.current, content.current])
			if (el) observer.observe(el)
		return () => {
			window.removeEventListener("scroll", follower.scrolled)
			observer.disconnect()
			follower.rest()
		}
	}, [scroll, follower])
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
