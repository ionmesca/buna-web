// The arrow keys, with a recipe open beside its list: they go to the one before or after it, which
// takes its place, and among cards Up and Down go by lines, from one list into the next. With the focus in the recipe Up and Down
// scroll it, as anywhere, and only Left and Right go on.
import { type RefObject, useEffect, useRef } from "react"
import { type Arrow, freeArrows } from "@/actions"
import { askOpenIn } from "./ask-state"
import { currentHref } from "./router-port"
import { PAGE_SCROLLER } from "./scroll-place"

const RECIPES = `${PAGE_SCROLLER} [data-opens-beside]:not([inert] *)`
/** How often a key held down goes on, in milliseconds: each recipe has time to be drawn. */
const HELD = 150

const sideways = (arrow: Arrow) => arrow === "ArrowLeft" || arrow === "ArrowRight"
const forward = (arrow: Arrow) => arrow === "ArrowRight" || arrow === "ArrowDown"

/** The cards a recipe stands among, and how many of them make a line: a grid's columns, all of a row.
 *  In any other list each recipe is a line of its own. */
function linesOf(recipe: HTMLElement, recipes: HTMLElement[]) {
	const cards = recipe.closest("[data-cards], [data-row]")
	if (!cards) return { among: [recipe], columns: 1 }
	const among = recipes.filter((other) => cards.contains(other))
	const columns = cards.matches("[data-row]")
		? among.length
		: getComputedStyle(cards).gridTemplateColumns.split(" ").length
	return { among, columns }
}

/** The recipe a line under or over the nth, as far along it. */
function lineOn(down: boolean, nth: number, recipes: HTMLElement[]): HTMLElement | undefined {
	const { among, columns } = linesOf(recipes[nth] as HTMLElement, recipes)
	const at = among.indexOf(recipes[nth] as HTMLElement)
	const within = among[down ? at + columns : at - columns]
	if (within) return within
	const beyond = recipes[down ? nth - at + among.length : nth - at - 1]
	if (!beyond) return undefined
	const next = linesOf(beyond, recipes)
	const last = next.among.length - 1
	const line = down ? 0 : last - (last % next.columns)
	return next.among[Math.min(line + Math.min(at % columns, next.columns - 1), last)]
}

/** The recipe the arrow leads to: from the one that has the focus, or else the one that is open. With
 *  neither in the list the first is next. */
function leadsTo(arrow: Arrow): HTMLElement | undefined {
	const recipes = [...document.querySelectorAll<HTMLElement>(RECIPES)]
	const focused = recipes.indexOf(document.activeElement as HTMLElement)
	const nth = focused >= 0 ? focused : recipes.findIndex((recipe) => recipe.ariaCurrent === "true")
	if (nth < 0) return forward(arrow) ? recipes[0] : undefined
	return sideways(arrow)
		? recipes[nth + (forward(arrow) ? 1 : -1)]
		: lineOn(forward(arrow), nth, recipes)
}

/** Where the arrows are the list's: a recipe in it has the focus, or nothing has. */
const onList = (now: Element | null) =>
	!now || now.matches(`body, ${PAGE_SCROLLER}, [data-opens-beside]`)

/** Listens while a recipe stands beside the list. True from an arrow's step until the card has the next
 *  recipe: the focus stays in the list then. */
export function useStepping(card: RefObject<HTMLElement | null>, stands: boolean) {
	const stepped = useRef(false)
	useEffect(() => {
		if (!stands) return
		let last = 0
		return freeArrows((arrow, event) => {
			const now = document.activeElement
			const reads = Boolean(card.current?.contains(now))
			if (askOpenIn(new URL(currentHref()).search) || !card.current?.checkVisibility()) return false
			if (!(reads ? sideways(arrow) : onList(now))) return false
			const next = leadsTo(arrow)
			if (!next) return false
			if (event.repeat && event.timeStamp - last < HELD) return true
			last = event.timeStamp
			if (!reads) next.focus({ preventScroll: true })
			next.scrollIntoView({ block: "nearest" })
			if (next.ariaCurrent === "true") return true
			stepped.current = !reads
			next.click()
			return true
		})
	}, [card, stands])
	return stepped
}
