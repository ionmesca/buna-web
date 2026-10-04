// The Cook wheel's geometry (recipe-proto v1 brief 6.2, native CookStepsList): a column of step
// cards in a scroller. The current step rests on a reading line, unless it is tall enough to run
// into the bottom stack's fade; then it rises, never above the line's minimum, until its last
// line clears. The current step is the last card whose top has crossed a fixed detection line, so
// a raised card still counts. Scrolling by hand moves the step; a step chosen by Next, a key or
// the steps list scrolls the wheel (smooth for a pointer, at once for a key or reduced motion).
import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { useBackend } from "@/backend"

const FADE = 56
const GAP = 8
const DETECT = 30

export type MoveOrigin = "scroll" | "pointer" | "key"

export interface WheelGeometry {
	/** Column padding: the first card on the reading line, the last able to reach its rest. */
	paddingTop: number
	paddingBottom: number
	/** Height of the scrim behind the bottom stack (opaque behind it, then a 56 px fade). */
	bottomScrim: number
}

interface Lines {
	height: number
	def: number
	min: number
	stackTop: number
}

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi)

/** Where a card rests: on the reading line, or higher (never above the minimum) when it is tall. */
const restOf = (card: HTMLElement, l: Lines) =>
	clamp(Math.round(l.stackTop - GAP - FADE - card.offsetHeight), l.min, l.def)

/** Phone: the line sits under the chrome. Desktop: 30% down the wheel. */
function measure(
	wheel: HTMLElement,
	stack: HTMLElement | null,
	chromeBottom: number | undefined,
): Lines {
	const height = wheel.clientHeight
	const top = wheel.getBoundingClientRect().top
	let stackTop = height
	for (const child of Array.from(stack?.children ?? []))
		if ((child as HTMLElement).offsetHeight)
			stackTop = Math.min(stackTop, child.getBoundingClientRect().top - top)
	if (chromeBottom === undefined)
		return {
			height,
			def: Math.round(height * 0.3),
			min: Math.max(56, Math.round(height * 0.12)),
			stackTop,
		}
	return { height, def: chromeBottom + 38, min: chromeBottom + 10, stackTop }
}

function geometryOf(l: Lines, last: HTMLElement | null | undefined): WheelGeometry {
	return {
		paddingTop: l.def,
		paddingBottom: last ? Math.max(0, l.height - (restOf(last, l) + last.offsetHeight)) : 0,
		bottomScrim: Math.max(0, Math.round(l.height - l.stackTop + GAP + FADE)),
	}
}

const same = (a: WheelGeometry, b: WheelGeometry) =>
	Math.abs(a.paddingTop - b.paddingTop) < 1 &&
	Math.abs(a.paddingBottom - b.paddingBottom) < 1 &&
	Math.abs(a.bottomScrim - b.bottomScrim) < 1

export interface WheelOptions {
	step: number
	count: number
	onStep: (step: number) => void
	/** Phone: the chrome over the wheel ends here (px from the wheel's top). Desktop: undefined. */
	chromeBottom: number | undefined
	stackRef: RefObject<HTMLElement | null>
	reduced: boolean
	/** Who moved the step last; the wheel follows anything but its own scroll. */
	origin: RefObject<MoveOrigin>
}

export function useWheel(options: WheelOptions) {
	const { step, count, chromeBottom, stackRef, reduced } = options
	const wheelRef = useRef<HTMLDivElement>(null)
	const cards = useRef<Array<HTMLElement | null>>([])
	const target = useRef<number | null>(null)
	const lines = useRef<Lines | null>(null)
	const [geometry, setGeometry] = useState<WheelGeometry>({
		paddingTop: 0,
		paddingBottom: 0,
		bottomScrim: 0,
	})

	const scrollTo = useCallback((index: number, behavior: ScrollBehavior) => {
		const wheel = wheelRef.current
		const card = cards.current[index]
		const l = lines.current
		if (!wheel || !card || !l) return
		target.current = behavior === "smooth" ? index : null
		wheel.scrollTo({ top: card.offsetTop - restOf(card, l), behavior })
	}, [])

	const layout = useCallback(() => {
		if (!wheelRef.current) return
		const l = measure(wheelRef.current, stackRef.current, chromeBottom)
		const before = lines.current
		lines.current = l
		const next = geometryOf(l, cards.current[count - 1])
		setGeometry((g) => (same(g, next) ? g : next))
		// The stack grew or shrank (a timer started): the current card re-settles above it.
		if (before && Math.abs(before.stackTop - l.stackTop) > 1 && target.current === null)
			scrollTo(step, reduced ? "auto" : "smooth")
	}, [stackRef, chromeBottom, count, scrollTo, step, reduced])

	useLayoutEffect(() => {
		layout()
		const observer = new ResizeObserver(() => layout())
		if (wheelRef.current) observer.observe(wheelRef.current)
		if (stackRef.current) observer.observe(stackRef.current)
		for (const card of cards.current) if (card) observer.observe(card)
		return () => observer.disconnect()
	}, [layout, stackRef])

	const scroll = useWheelScroll(options, { wheelRef, cards, target, lines, scrollTo }, geometry)
	const cardRef = useCallback(
		(index: number) => (el: HTMLElement | null) => {
			cards.current[index] = el
		},
		[],
	)
	return { wheelRef, cardRef, geometry, ...scroll }
}

interface WheelParts {
	wheelRef: RefObject<HTMLDivElement | null>
	cards: RefObject<Array<HTMLElement | null>>
	target: RefObject<number | null>
	lines: RefObject<Lines | null>
	scrollTo: (index: number, behavior: ScrollBehavior) => void
}

/** The two directions: the step follows a hand on the wheel; the wheel follows any other move. */
function useWheelScroll(options: WheelOptions, parts: WheelParts, geometry: WheelGeometry) {
	const { step, onStep, reduced, origin } = options
	const { wheelRef, cards, target, lines, scrollTo } = parts
	const { clock } = useBackend()
	const settle = useRef<() => void>(() => {})
	const placed = useRef(false)

	// biome-ignore lint/correctness/useExhaustiveDependencies: runs when the step or the padding lands
	useLayoutEffect(() => {
		if (!lines.current || geometry.paddingTop === 0) return
		if (!placed.current) {
			placed.current = true
			scrollTo(step, "auto")
			return
		}
		if (origin.current === "scroll") return
		scrollTo(step, origin.current === "pointer" && !reduced ? "smooth" : "auto")
	}, [step, geometry.paddingTop])

	const onScroll = useCallback(() => {
		const wheel = wheelRef.current
		const l = lines.current
		if (!wheel || !l) return
		let current = 0
		cards.current.forEach((card, i) => {
			if (card && card.offsetTop - wheel.scrollTop <= l.def + DETECT) current = i
		})
		// A smooth scroll on its way to a step does not drag the step through the ones between.
		settle.current()
		settle.current = clock.after(160, () => {
			target.current = null
		})
		if (target.current !== null && current !== target.current) return
		if (current !== step) {
			origin.current = "scroll"
			onStep(current)
		}
	}, [clock, onStep, step, origin, wheelRef, lines, cards, target])

	/** A hand on the wheel takes over from a scroll still on its way. */
	const release = useCallback(() => {
		target.current = null
	}, [target])

	useEffect(() => () => settle.current(), [])
	return { onScroll, release }
}
