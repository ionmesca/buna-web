// The Cook wheel's geometry (native CookStepsList): a column of step cards in a scroller. The
// current step rests on a reading line, just under the chrome, unless it is tall
// enough to run into the bottom stack's fade; then it rises, never above the line's minimum, until
// its last line clears. The current step is the last card whose top has crossed a fixed detection
// line, so a raised card still counts. Scrolling by hand moves the step; a step chosen by Next, a
// tap or the steps list brings the wheel along: it glides on the house spring (glide.ts), and is
// there at once for a key (ADR 0014) or with reduced motion. When the room changes (a timer starts
// or stops, the window turns) a card at its rest settles again; one the person has read on in stays
// under their eyes.
import { type RefObject, useCallback, useLayoutEffect, useRef, useState } from "react"
import { createGlide, type Glide } from "./glide"

const FADE = 56
/** The top scrim ends here under the chrome, so a card raised to the minimum is never under it. */
export const TOP_FADE = 20
const GAP = 8
/** The least the reading line stands under the chrome. */
const LINE = 28
const DETECT = 30

export type MoveOrigin = "scroll" | "pointer" | "key"

export interface WheelGeometry {
	/** Column padding: the first card on the reading line, the last able to be read to its end. */
	paddingTop: number
	paddingBottom: number
	/** Height of the scrim behind the bottom stack (opaque behind it, then a 56 px fade). */
	bottomScrim: number
	/** How far the timers and Next reach up from the window's bottom edge. */
	clear: number
}

/** Where the person is: the step, and how far they have read on in it by hand. */
export interface Place {
	step: number
	/** Absent at rest: how far the card's top has gone past the reading line, and its height then. */
	read?: { past: number; height: number }
}

interface Lines {
	/** From the wheel's bottom edge to the window's. */
	below: number
	width: number
	height: number
	def: number
	min: number
	stackTop: number
}

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi)

/** Where a card rests: on the reading line, or higher (never above the minimum) when it is tall. */
const restOf = (card: HTMLElement, l: Lines) =>
	clamp(Math.round(l.stackTop - GAP - FADE - card.offsetHeight), l.min, l.def)

function measure(wheel: HTMLElement, stack: HTMLElement, chromeBottom: number): Lines {
	const height = wheel.clientHeight
	const { top, bottom } = wheel.getBoundingClientRect()
	// On a phone the timers are items of the stack's own rows and their list has no box, so they are
	// measured themselves: where they rest, not where a travelling one is, and none on its way out.
	const items = Array.from(stack.children).flatMap((el) =>
		el.getClientRects().length ? [el] : Array.from(el.children),
	) as HTMLElement[]
	const held = items.filter((el) => el.offsetHeight && !el.inert).map((el) => el.offsetTop)
	const stackTop = Math.min(height, stack.getBoundingClientRect().top - top + Math.min(...held))
	return {
		below: Math.max(0, Math.round(window.innerHeight - bottom)),
		width: wheel.clientWidth,
		height,
		def: chromeBottom + Math.max(LINE, Math.round((height - chromeBottom) * 0.04)),
		min: chromeBottom + TOP_FADE,
		stackTop,
	}
}

function geometryOf(l: Lines, last: HTMLElement | null | undefined): WheelGeometry {
	// Where the last card may end: at its rest, and never behind the timers and the finish button.
	const end = last ? Math.min(restOf(last, l) + last.offsetHeight, l.stackTop - GAP - FADE) : 0
	return {
		paddingTop: l.def,
		paddingBottom: last ? Math.max(0, l.height - end) : 0,
		bottomScrim: Math.max(0, Math.round(l.height - l.stackTop + GAP + FADE)),
		clear: Math.max(0, Math.round(l.height - l.stackTop)) + l.below,
	}
}

const same = (a: WheelGeometry, b: WheelGeometry) =>
	Math.abs(a.paddingTop - b.paddingTop) < 1 &&
	Math.abs(a.paddingBottom - b.paddingBottom) < 1 &&
	Math.abs(a.bottomScrim - b.bottomScrim) < 1 &&
	a.clear === b.clear

export interface WheelOptions {
	step: number
	count: number
	onStep: (step: number) => void
	/** The chrome over the wheel ends here (px from the wheel's top). Desktop's sits above it: 0. */
	chromeBottom: number
	/** The timers and Next: over the wheel's end on a phone, under it on a desktop. */
	stack: HTMLElement | null
	reduced: boolean
	/** Who moved the step last; the wheel follows anything but its own scroll. */
	origin: RefObject<MoveOrigin>
	/** Kept by the parent, so it outlives the wheel when a phone turned on its side changes frame. */
	place: RefObject<Place | null>
}

export function useWheel(options: WheelOptions) {
	const { count, chromeBottom, stack } = options
	const wheelRef = useRef<HTMLDivElement>(null)
	const cards = useRef<Array<HTMLElement | null>>([])
	const lines = useRef<Lines | null>(null)
	const glide = useRef<Glide | null>(null)
	const [geometry, setGeometry] = useState<WheelGeometry>({
		paddingTop: 0,
		paddingBottom: 0,
		bottomScrim: 0,
		clear: 0,
	})
	const columnRef = useCallback((column: HTMLElement | null) => {
		glide.current = column && createGlide(column)
	}, [])
	const redrawn = useRef(false)
	const parts = { wheelRef, cards, lines, glide, redrawn }
	const { hold, ...hand } = useWheelScroll(options, parts, geometry)

	const layout = useCallback(() => {
		if (!wheelRef.current || !stack) return
		const l = measure(wheelRef.current, stack, chromeBottom)
		const before = lines.current
		lines.current = l
		const next = geometryOf(l, cards.current[count - 1])
		setGeometry((g) => (same(g, next) ? g : next))
		redrawn.current = before?.height !== l.height || before.width !== l.width
		hold()
	}, [stack, chromeBottom, count, hold])

	useLayoutEffect(() => {
		layout()
		const observer = new ResizeObserver(() => layout())
		if (wheelRef.current) observer.observe(wheelRef.current)
		if (stack) observer.observe(stack)
		for (const card of cards.current) if (card) observer.observe(card)
		return () => observer.disconnect()
	}, [layout, stack])

	const cardRef = useCallback((index: number, el: HTMLElement | null) => {
		cards.current[index] = el
	}, [])
	return { wheelRef, columnRef, cardRef, geometry, ...hand }
}

interface WheelParts {
	wheelRef: RefObject<HTMLDivElement | null>
	cards: RefObject<Array<HTMLElement | null>>
	lines: RefObject<Lines | null>
	glide: RefObject<Glide | null>
	/** The last measure found another window, not just a taller or lower stack. */
	redrawn: RefObject<boolean>
}

/** The two directions: the step follows a hand on the wheel; the wheel follows any other move. */
function useWheelScroll(options: WheelOptions, parts: WheelParts, geometry: WheelGeometry) {
	const { step, onStep, reduced, origin, place } = options
	const { wheelRef, cards, lines, glide, redrawn } = parts
	/** The column has its padding, and the first card its place. */
	const placed = useRef(false)
	/** Where the wheel last put itself; a scroll event from anywhere else is a hand. */
	const own = useRef(Number.NaN)

	/** Puts the wheel where the place says: the card at its rest, or as far on as it was read. */
	const go = useCallback(
		(gliding: boolean) => {
			const wheel = wheelRef.current
			const l = lines.current
			const at = place.current
			const card = at && cards.current[at.step]
			if (!wheel || !l || !card) return
			const top = at.read
				? l.def - (at.read.past * card.offsetHeight) / at.read.height
				: restOf(card, l)
			const before = wheel.scrollTop
			if (Math.abs(card.offsetTop - top - before) < 1) return
			if (!gliding) glide.current?.stop()
			wheel.scrollTop = card.offsetTop - top
			own.current = wheel.scrollTop
			if (gliding) glide.current?.from(wheel.scrollTop - before)
		},
		[wheelRef, cards, lines, glide, place],
	)
	/** The room changed: keep the place. A card at its rest glides to the new one, in the same window. */
	const hold = useCallback(() => {
		const still = redrawn.current || place.current?.read || reduced
		if (placed.current) go(!still && origin.current !== "key")
	}, [go, place, origin, reduced, redrawn])

	// biome-ignore lint/correctness/useExhaustiveDependencies: a step chosen by anything but a hand
	useLayoutEffect(() => {
		// Its own scroll has put the place at the step already; a corrected recipe moves the step on from there.
		const scrolled = origin.current === "scroll" && place.current?.step === step
		if (!placed.current || scrolled) return
		place.current = { step }
		go(origin.current === "pointer" && !reduced)
	}, [step])

	// biome-ignore lint/correctness/useExhaustiveDependencies: runs when the padding lands
	useLayoutEffect(() => {
		if (!lines.current || geometry.paddingTop === 0) return
		if (placed.current) return hold()
		placed.current = true
		if (place.current?.step !== step) place.current = { step }
		go(false)
	}, [geometry])

	const onScroll = useCallback(() => {
		const wheel = wheelRef.current
		const l = lines.current
		if (!wheel || !l || Math.abs(wheel.scrollTop - own.current) < 1) return
		// A phone turned on its side while the wheel still moves: the cards already have their new widths and
		// the lines are the old ones. The place holds, and the next measure puts the wheel there.
		if (wheel.clientWidth !== l.width || wheel.clientHeight !== l.height) return
		own.current = Number.NaN
		let current = 0
		cards.current.forEach((card, i) => {
			if (card && card.offsetTop - wheel.scrollTop <= l.def + DETECT) current = i
		})
		const card = cards.current[current]
		if (!card) return
		const top = card.offsetTop - wheel.scrollTop
		const read = { past: l.def - top, height: card.offsetHeight }
		place.current =
			Math.abs(top - restOf(card, l)) <= 2 ? { step: current } : { step: current, read }
		if (current !== step) {
			origin.current = "scroll"
			onStep(current)
		}
	}, [onStep, step, origin, place, wheelRef, lines, cards])

	return { hold, onScroll, grab: useGrab(parts, onScroll) }
}

/** A hand on the wheel catches a glide where it is: the scroll goes to what is on screen, and that is
 *  the place from now on. The scroll event is too late to say so: the room may be measured again
 *  before it, and the wheel would go on under the hand. */
function useGrab({ glide, wheelRef }: WheelParts, onScroll: () => void) {
	return useCallback(() => {
		const left = glide.current?.stop() ?? 0
		if (!left || !wheelRef.current) return
		wheelRef.current.scrollTop -= left
		onScroll()
	}, [glide, wheelRef, onScroll])
}
