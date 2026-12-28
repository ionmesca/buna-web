// A chosen dish goes from the middle of the offer to its row in the plan, and is the row's picture once it is
// there. The row may come a moment later than the answer, and the list may still move: the dish waits, and
// follows it. With reduced motion, or where no row can be seen, it is simply there.
import { prefersReducedMotion } from "@/design-system/motion"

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
