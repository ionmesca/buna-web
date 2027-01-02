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

/** Its corners in its own pixels: half its side is a circle. */
const cornersOf = (frame: Element | null | undefined, side: number) =>
	frame ? Math.min(Number.parseFloat(getComputedStyle(frame).borderRadius) || 0, side / 2) : 0

/** Taken when it is chosen, because its place goes to the next dish. It may still be turning. */
export function liftOff(dish: HTMLElement | null | undefined) {
	const picture = dish?.querySelector("img")
	if (!dish || !picture || prefersReducedMotion()) return null
	const box = picture.getBoundingClientRect()
	const turn = Number.parseFloat((dish.firstElementChild as HTMLElement).style.rotate) || 0
	const lean = (turn * Math.PI) / 180
	const side = box.width / (Math.abs(Math.cos(lean)) + Math.abs(Math.sin(lean)))
	const from = {
		side,
		turn,
		x: box.x + box.width / 2,
		y: box.y + box.height / 2,
		corners: cornersOf(picture.closest(".overflow-hidden"), side),
	}
	const flyer = document.createElement("img")
	flyer.src = picture.src
	flyer.alt = ""
	flyer.className = "pointer-events-none fixed top-0 left-0 z-[30] object-cover"
	flyer.style.width = flyer.style.height = `${side}px`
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
		const box = target?.getBoundingClientRect()
		const size = box ? box.width / from.side : 1
		const done = eased(t)
		// Up a little on its way, as a thing that is put somewhere is lifted first.
		const lift = Math.sin(Math.PI * t) * -28
		const x = between(from.x, box ? box.x + box.width / 2 : from.x, done) - from.side / 2
		const y = between(from.y, box ? box.y + box.height / 2 : from.y, done) - from.side / 2 + lift
		flyer.style.transform = `translate(${x}px, ${y}px) rotate(${from.turn * (1 - done)}deg) scale(${between(1, size, done)})`
		// A round photo gets the corners of its row's picture.
		if (from.corners && box)
			flyer.style.borderRadius = `${between(from.corners, cornersOf(target, box.width) / size, done)}px`
		else if (from.corners) flyer.style.borderRadius = `${from.corners}px`
		requestAnimationFrame(frame)
	}
	document.body.append(flyer)
	frame(asked)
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
