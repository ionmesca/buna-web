// A chosen dish goes from the middle of the offer to its row in the plan, and is the row's picture once it is
// there. The row may come a moment later than the answer, and the list may still move: the dish waits, and
// follows it. With reduced motion, or where no row can be seen, it is simply there.
import { prefersReducedMotion } from "@/design-system/motion"
import { lost } from "@/lib/focus-kept"

const FLIGHT = 560
/** A row that has not come by now is not on this page. */
const WAIT = 900

const eased = (t: number) => 1 - (1 - t) ** 3
const between = (from: number, to: number, t: number) => from + (to - from) * t

/** Taken when it is chosen, because its place goes to the next dish. */
export function liftOff(dish: HTMLElement | null | undefined) {
	const picture = dish?.querySelector("img")
	if (!dish || !picture || prefersReducedMotion()) return null
	const from = picture.getBoundingClientRect()
	const flyer = document.createElement("img")
	flyer.src = picture.src
	flyer.alt = ""
	flyer.className = "pointer-events-none fixed top-0 left-0 z-[30] origin-top-left object-cover"
	flyer.style.width = `${from.width}px`
	flyer.style.height = `${from.height}px`
	const frame = picture.closest(".overflow-hidden")
	if (frame) flyer.style.borderRadius = getComputedStyle(frame).borderRadius
	return { from, flyer }
}

/** Where a dinner's picture is in the list of days. */
export const rowPicture = (day: string, title: string) => () =>
	document
		.querySelector(`#plan-day-${CSS.escape(day)}`)
		?.closest("section")
		?.querySelector<HTMLElement>(
			`[data-row-body][aria-label^="${CSS.escape(title)}"] > :first-child`,
		)

export function land(
	lifted: ReturnType<typeof liftOff>,
	find: () => HTMLElement | null | undefined,
) {
	if (!lifted) return
	const { from, flyer } = lifted
	const asked = performance.now()
	let began = 0
	let target: HTMLElement | null | undefined
	const end = () => {
		flyer.remove()
		target?.style.removeProperty("opacity")
	}
	const frame = (now: number) => {
		const found = find()
		if (found !== target) target?.style.removeProperty("opacity")
		target = found
		if (!target && (began || now - asked > WAIT)) return end()
		if (target) {
			began ||= now
			target.style.opacity = "0"
		}
		const t = began ? Math.min((now - began) / FLIGHT, 1) : 0
		if (t === 1) return end()
		const to = target?.getBoundingClientRect() ?? from
		const done = eased(t)
		// Up a little on its way, as a thing that is put somewhere is lifted first.
		const lift = Math.sin(Math.PI * t) * -28
		const x = between(from.x, to.x, done)
		const y = between(from.y, to.y, done) + lift
		flyer.style.transform = `translate(${x}px, ${y}px) scale(${between(1, to.width / from.width, done)})`
		requestAnimationFrame(frame)
	}
	document.body.append(flyer)
	requestAnimationFrame(frame)
}

const AGAIN = 200
const TRIES = 10

let looking: ReturnType<typeof setTimeout> | undefined

/** The button that was pressed went with its evening: the keyboard goes on with the next one's, in the sheet if one
 *  is open. With nothing more to ask it is on what there is to do there, or on the day's row in the list. Only the
 *  last dinner's day counts. */
export function toTheAsk(day: string, after = 0) {
	clearTimeout(looking)
	looking = setTimeout(() => look(day, TRIES), after)
}

function look(day: string, tries: number) {
	if (lost()) {
		const place = [...document.querySelectorAll("[role=dialog]")].at(-1) ?? document
		const next =
			[...place.querySelectorAll<HTMLElement>("[data-ask]")].at(-1) ??
			place.querySelector<HTMLElement>("[data-acts] :is(a, button)") ??
			place
				.querySelector(`#plan-day-${CSS.escape(day)}`)
				?.closest("section")
				?.querySelector<HTMLElement>("li :is(a, button)")
		next?.focus({ preventScroll: true })
	}
	// The next dishes may still be on their way, and the button with them, or this one on its way out.
	const sure = !lost() && !document.activeElement?.matches("[data-ask]")
	if (!sure && tries) looking = setTimeout(() => look(day, tries - 1), AGAIN)
}
