// The names of icon-only buttons, shown (web only: native has the Large Content Viewer). One tooltip
// for the whole app. It listens on the document and reads the button under the pointer or the
// keyboard focus: `data-tip` marks the button (IconButton and Button's icon sizes set it),
// (`data-tip="right"` puts the name beside it, in a column of icons; `data-tip="cut"` shows it only
// while the button has too little room for the words on it), `aria-label` is the name and `aria-keyshortcuts` the key, so a list of hundreds costs nothing.
// It waits for a short rest, then neighbours show theirs at once. Never on touch; a press, a scroll
// or Escape puts it away, and it stays away until the pointer or the focus moves on.
import { useEffect, useRef, useState } from "react"
import { keysOnScreen } from "@/lib/keys"
import { Tooltip, TooltipContent } from "../primitives/tooltip"

/** How long a pointer rests before the first name shows, ms. */
const REST = 450
/** How long after one name closes the next still shows at once, ms. */
const WARM = 400

interface Tip {
	button: Element
	name: string
	keys: string | null
	instant: boolean
}

const tipped = (target: EventTarget | null) =>
	target instanceof Element ? target.closest("[data-tip]") : null

/** Words with "…" at their end. */
const isCut = (button: Element) =>
	[...button.querySelectorAll(".truncate")].some((words) => words.scrollWidth > words.clientWidth)

/** The button's name, unless its own menu is open or it has left the page. A name's first words say
 *  what the button does; after a comma it says to whom ("Meal options, Miso salmon"), for people who
 *  cannot see the row it sits in, so the tip leaves that out. */
function read(button: Element, instant: boolean): Tip | null {
	const name = button.getAttribute("aria-label")?.split(", ")[0]
	if (!name || !button.isConnected || button.getAttribute("aria-expanded") === "true") return null
	if (button.getAttribute("data-tip") === "cut" && !isCut(button)) return null
	return { button, name, keys: button.getAttribute("aria-keyshortcuts"), instant }
}

interface NameTipsProps {
	/** The app's Escape listener (`beforeEscape` in src/actions, where every window key lives): it runs
	 *  what it is given before anything open hears the key, and returns the function that stops it. */
	beforeEscape: (run: () => void) => () => void
}

export function NameTips({ beforeEscape }: NameTipsProps) {
	// The last tip stays while it fades out.
	const [tip, setTip] = useState<Tip | null>(null)
	const [open, setOpen] = useState(false)
	const hide = useRef<() => void>(() => undefined)
	useEffect(() => {
		let over: Element | null = null
		let timer: ReturnType<typeof setTimeout> | undefined
		let shown = false
		let closedAt = Number.NEGATIVE_INFINITY
		const close = () => {
			clearTimeout(timer)
			if (!shown) return
			shown = false
			closedAt = performance.now()
			setOpen(false)
		}
		const show = (button: Element, instant: boolean) => {
			const next = read(button, instant)
			if (!next) return close()
			shown = true
			setTip(next)
			setOpen(true)
		}
		const rest = (button: Element | null) => {
			if (button === over) return
			over = button
			const warm = shown || performance.now() - closedAt < WARM
			if (!button) return close()
			clearTimeout(timer)
			if (warm) show(button, true)
			else timer = setTimeout(show, REST, button, false)
		}
		const onOver = (event: PointerEvent) => {
			if (event.pointerType !== "touch") rest(tipped(event.target))
		}
		const onFocus = (event: FocusEvent) => {
			const button = tipped(event.target)
			if (button?.matches(":focus-visible")) rest(button)
		}
		const leave = () => rest(null)
		const events = new AbortController()
		const options = { capture: true, passive: true, signal: events.signal }
		document.addEventListener("pointerover", onOver, options)
		document.addEventListener("focusin", onFocus, options)
		document.addEventListener("focusout", leave, options)
		document.documentElement.addEventListener("pointerleave", leave, { signal: events.signal })
		document.addEventListener("pointerdown", close, options)
		document.addEventListener("click", close, options)
		document.addEventListener("scroll", close, options)
		// Before the tip's own layer hears it: one Escape puts the name away and still
		// closes the sheet or menu around the button.
		const stopEscape = beforeEscape(close)
		hide.current = close
		return () => {
			events.abort()
			stopEscape()
			clearTimeout(timer)
		}
	}, [beforeEscape])
	return (
		<Tooltip open={open} onOpenChange={(next) => !next && hide.current()}>
			{tip ? (
				<TooltipContent
					anchor={tip.button}
					side={tip.button.getAttribute("data-tip") === "right" ? "right" : "bottom"}
					className={tip.instant ? "duration-0" : undefined}
					aria-hidden="true"
				>
					{tip.name}
					{tip.keys ? <span className="opacity-70">{keysOnScreen(tip.keys)}</span> : null}
				</TooltipContent>
			) : null}
		</Tooltip>
	)
}
