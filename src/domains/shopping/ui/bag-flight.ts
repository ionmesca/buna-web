// How a thing comes into the bag: what was just ticked flies there from its row and drops in, and the bag
// gives a little under it. Where its row cannot be seen (someone else ticked it, the list is scrolled) it
// only drops in. Once each, under a second; with reduced motion it is simply there.
import { prefersReducedMotion } from "@/design-system/motion"

const FLIGHT = 620
/** Several ticked at once follow each other. */
const APART = 70
const FLYING = "data-flying"

const middle = (box: DOMRect) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 })

/** On the screen, with nothing over it. */
function inSight(node: Element, within: string) {
	const box = node.getBoundingClientRect()
	if (!box.width) return false
	const { x, y } = middle(box)
	return Boolean(document.elementFromPoint(x, y)?.closest(within)?.contains(node))
}

/** The row pressed last: grouped by recipe, a thing two dishes need stands in the list twice. */
let pressed: Element | null = null
export function pressedIn(button: Element) {
	pressed = button.closest("[data-menu-for]")
}

const rowPicture = (id: string) => {
	const row = `[data-food="${CSS.escape(id)}"]`
	const seen = [...document.querySelectorAll(`${row} img`)].filter((one) => inSight(one, row))
	return seen.find((one) => pressed?.contains(one)) ?? seen[0]
}

function fly(from: Element, thing: HTMLImageElement, delay: number) {
	const start = middle(from.getBoundingClientRect())
	const end = middle(thing.getBoundingClientRect())
	// The box of a turned picture is wider than the picture.
	const side = thing.offsetWidth
	const flyer = document.createElement("img")
	flyer.src = thing.src
	flyer.alt = ""
	flyer.setAttribute(FLYING, "")
	flyer.className =
		"pointer-events-none fixed top-0 left-0 z-[30] object-contain drop-shadow-[0_8px_8px_rgb(0_0_0/.2)]"
	flyer.style.width = `${side}px`
	flyer.style.height = `${side}px`
	document.body.append(flyer)
	const small = from.getBoundingClientRect().width / side
	const at = (x: number, y: number, scale: number, turn: number) =>
		`translate(${x - side / 2}px, ${y - side / 2}px) scale(${scale}) rotate(${turn}deg)`
	const top = Math.max(side / 2, Math.min(start.y, end.y) - 70)
	const flight = flyer.animate(
		[
			{ transform: at(start.x, start.y, small, 0), easing: "ease-out" },
			{
				transform: at((start.x + end.x) / 2, top, (1 + small) / 2, 18),
				easing: "ease-in-out",
			},
			{ transform: at(end.x, end.y, 1, 8) },
		],
		{ duration: FLIGHT, delay, fill: "backwards" },
	)
	const gone = () => flyer.remove()
	flight.finished.then(gone, gone)
	return flight
}

const LAND: Keyframe[] = [{ translate: "0 -26%" }, { translate: "0 4%" }, { translate: "none" }]
const DROP: Keyframe[] = [{ translate: "0 -46%", opacity: 0 }, { translate: "0 4%" }, {}]
const GIVE: Keyframe[] = [
	{ transform: "none" },
	{ transform: "scale(1.03, .97)" },
	{ transform: "scale(.99, 1.01)" },
	{ transform: "none" },
]
const HOP: Keyframe[] = [
	{ transform: "none" },
	{ transform: "translateY(-10px) scale(.98, 1.03)" },
	{ transform: "scale(1.03, .96)" },
	{ transform: "none" },
]

/** `thing` has just come into its bag for the line `id`. The answer stops it where it is. */
export function arrive(thing: HTMLImageElement, id: string): () => void {
	const bag = thing.closest<HTMLElement>("[data-bag]")
	if (!bag || prefersReducedMotion() || !inSight(bag, "[data-bag]")) return () => {}
	const delay = document.querySelectorAll(`[${FLYING}]`).length * APART
	const row = rowPicture(id)
	const land = delay + (row ? FLIGHT : 0)
	const runs = row ? [fly(row, thing, delay)] : []
	if (row) runs.push(thing.animate([{ opacity: 0 }, { opacity: 0 }], { duration: land }))
	runs.push(
		thing.animate(row ? LAND : DROP, {
			duration: row ? 260 : 420,
			delay: land,
			easing: "ease-out",
			fill: "backwards",
		}),
		bag.animate("full" in bag.dataset ? HOP : GIVE, {
			duration: "full" in bag.dataset ? 600 : 340,
			delay: land,
			easing: "ease-out",
		}),
	)
	return () => {
		for (const run of runs) run.cancel()
	}
}
