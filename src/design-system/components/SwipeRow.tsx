// A row whose one action a finger can also reach by swiping it left (native `.swipeActions`): the
// row follows the finger, past half of the button it stays open, and a long swipe does the action at
// once. The action must have another door (the row's menu): the button is on the page only while the
// row is swiped, so nobody tabs past a hidden control on every row. A mouse and a pen never swipe.
//
// The row moves by itself, outside React, so a list of hundreds re-renders nothing under the finger.
import {
	type PointerEvent,
	type ReactNode,
	type RefObject,
	useEffect,
	useRef,
	useState,
} from "react"
import { cn } from "../cn"
import { Icon, type IconName } from "../icons/Icon"
import { settleMs } from "../motion"

export interface SwipeRowProps {
	/** `onAction` may return its promise: the row stays as it was left until the answer. */
	action: { label: string; icon: IconName; onAction(): unknown }
	/** The row's own press, drawn on the page's ground. */
	children: ReactNode
	className?: string
}

/** How wide the button stands open. */
const OPEN = 80
/** A move this long is a swipe or a scroll, not a tap (iOS's 10 pt). */
const SLOP = 10
/** Held still this long, the finger is opening the row's menu (Base UI's long press is 500 ms). */
const HOLD_MS = 450
/** Swiped past this share of the row, letting go does the action. */
const FULL = 0.55

interface Drag {
	id: number
	x: number
	y: number
	at: number
	/** Where the row stood when the finger came down. */
	from: number
	by: number
	swiping: boolean
}

/** Zoomed in, a finger that goes sideways looks around the page; it must not remove what it touches.
 *  What a touch may do is settled before it starts, so the page says so as soon as it is zoomed. */
const zoomedIn = () => (window.visualViewport?.scale ?? 1) > 1.01
globalThis.window?.visualViewport?.addEventListener("resize", () =>
	document.documentElement.toggleAttribute("data-zoomed", zoomedIn()),
)

/** Where the row is now, wherever it is on its way to. */
const standsAt = (face: HTMLElement) => new DOMMatrixReadOnly(getComputedStyle(face).transform).m41

/** Puts the row there: at once under the finger, or on its spring. */
function put(face: HTMLElement | null, x: number, settle: boolean) {
	if (!face) return
	face.style.transitionDuration = settle ? "" : "0s"
	face.style.transform = x === 0 ? "" : `translateX(${x}px)`
}

/** An open row closes when the finger goes to anything else, or the page scrolls. */
function useShutOutside(
	open: boolean,
	box: RefObject<HTMLDivElement | null>,
	face: RefObject<HTMLDivElement | null>,
	setOpen: (open: boolean) => void,
) {
	useEffect(() => {
		if (!open) return
		const shut = (event: Event) => {
			if (event.type !== "scroll" && box.current?.contains(event.target as Node)) return
			put(face.current, 0, true)
			setOpen(false)
		}
		document.addEventListener("pointerdown", shut, true)
		document.addEventListener("scroll", shut, { capture: true, passive: true })
		return () => {
			document.removeEventListener("pointerdown", shut, true)
			document.removeEventListener("scroll", shut, true)
		}
	}, [open, box, face, setOpen])
}

/** What a finger that has moved is doing: nothing sure yet, swiping this row, or something else. */
function readMove(now: Drag, event: PointerEvent): "unsure" | "swipe" | "other" {
	const down = Math.abs(event.clientY - now.y)
	if (Math.max(Math.abs(now.by), down) < SLOP) return "unsure"
	const sideways = Math.abs(now.by) > down && (now.by < 0 || now.from < 0)
	return sideways && event.timeStamp - now.at <= HOLD_MS ? "swipe" : "other"
}

/** Where the row goes when the finger lifts: it acts, stays open, or goes back. */
function readLift(now: Drag, width: number): "act" | "open" | "close" {
	const pulled = -(now.from + now.by)
	if (pulled > width * FULL) return "act"
	return pulled < OPEN / 2 || now.by > OPEN / 4 ? "close" : "open"
}

/** Brings the row under the finger, without the jump of the slop. */
function takeHold(now: Drag, event: PointerEvent) {
	now.swiping = true
	now.x = event.clientX
	now.by = 0
	event.currentTarget.setPointerCapture(event.pointerId)
}

/** Does the action. The row stays as the finger left it, and takes nothing else, until it is done: the
 *  list folds it away from there. If it was refused the row is still here then, and goes back. */
function useAct(onAction: () => unknown, close: () => void) {
	const acting = useRef(false)
	const act = async () => {
		acting.current = true
		const settled = new Promise((done) => setTimeout(done, settleMs("snappy-selection")))
		await Promise.allSettled([onAction(), settled])
		acting.current = false
		close()
	}
	return { act, acting }
}

function useSwipe(onAction: () => unknown) {
	const box = useRef<HTMLDivElement>(null)
	const face = useRef<HTMLDivElement>(null)
	const button = useRef<HTMLButtonElement>(null)
	const drag = useRef<Drag | null>(null)
	const swallow = useRef(false)
	/** The button is on the page: the row is off its place, or on its way back. */
	const [out, setOut] = useState(false)
	const [open, setOpen] = useState(false)

	const close = () => {
		// Already home, so no transition will say when it got there.
		if (face.current && standsAt(face.current) === 0) setOut(false)
		put(face.current, 0, true)
		setOpen(false)
	}
	useShutOutside(open, box, face, setOpen)

	const { act, acting } = useAct(onAction, close)
	const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
		swallow.current = false
		if (acting.current) return
		if (event.pointerType !== "touch" || !event.isPrimary || !face.current || zoomedIn()) return
		const { pointerId: id, clientX: x, clientY: y, timeStamp: at } = event
		drag.current = { id, x, y, at, from: standsAt(face.current), by: 0, swiping: false }
	}
	const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
		const now = drag.current
		if (!now || now.id !== event.pointerId) return
		now.by = event.clientX - now.x
		if (!now.swiping) {
			const move = readMove(now, event)
			if (move === "other") drag.current = null
			if (move !== "swipe") return
			takeHold(now, event)
			setOut(true)
		}
		put(face.current, Math.min(0, now.from + now.by), false)
	}
	const onPointerEnd = (event: PointerEvent<HTMLDivElement>) => {
		const now = drag.current
		drag.current = null
		if (!now?.swiping || !face.current) return
		swallow.current = true
		const lift = readLift(now, box.current?.offsetWidth ?? 0)
		if (event.type === "pointercancel" || lift === "close") return close()
		if (lift === "act") return act()
		put(face.current, -OPEN, true)
		setOpen(true)
	}
	return {
		box,
		face,
		button,
		out,
		act,
		handlers: {
			onPointerDown,
			onPointerMove,
			onPointerUp: onPointerEnd,
			onPointerCancel: onPointerEnd,
			/** The lift of a swipe is not a tap, and a tap on an open row only closes it. */
			onClickCapture: (event: React.MouseEvent) => {
				const shut = open && !button.current?.contains(event.target as Node)
				if (!swallow.current && !shut && !acting.current) return
				event.stopPropagation()
				event.preventDefault()
				if (!swallow.current && !acting.current) close()
				swallow.current = false
			},
		},
		onSettled: () => {
			if (!drag.current?.swiping && face.current && standsAt(face.current) === 0) setOut(false)
		},
	}
}

export function SwipeRow({ action, children, className }: SwipeRowProps) {
	const { box, face, button, out, act, handlers, onSettled } = useSwipe(action.onAction)
	return (
		<div ref={box} className={cn("relative", out && "overflow-x-clip", className)} {...handlers}>
			<div
				ref={face}
				onTransitionEnd={(event) => event.target === face.current && onSettled()}
				className="relative touch-pan-y touch-pinch-zoom in-data-zoomed:touch-auto transition-transform duration-(--dur-snappy-selection) ease-snappy"
			>
				{children}
				{out ? (
					<button
						ref={button}
						type="button"
						aria-label={action.label}
						onClick={act}
						// As wide as the row, so a longer pull never runs out of button.
						className="absolute inset-y-0 left-full flex w-full cursor-pointer items-center bg-status-error text-ink-on-solid"
					>
						<span className="grid w-20 place-items-center">
							<Icon name={action.icon} size="lg" active />
						</span>
					</button>
				) : null}
			</div>
		</div>
	)
}
