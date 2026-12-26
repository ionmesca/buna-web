// The arrow keys, with a recipe open beside its list: they go to the one before or after it, which
// takes its place, and in a grid Up and Down go by rows. With the focus in the recipe Up and Down
// scroll it, as anywhere, and only Left and Right go on.
import { type RefObject, useEffect, useRef } from "react"
import { type Arrow, freeArrows } from "@/actions"
import { askOpenIn } from "./ask-state"
import { currentHref } from "./router-port"
import { PAGE_SCROLLER } from "./scroll-place"

const RECIPES = `${PAGE_SCROLLER} [data-opens-beside]:not([inert] *)`
/** How often a key held down goes on, in milliseconds: each recipe has time to be drawn. */
const HELD = 150

const columnsOf = (recipe: Element | undefined) => {
	const grid = recipe?.closest("[data-cards]")
	return grid ? getComputedStyle(grid).gridTemplateColumns.split(" ").length : 1
}

const sideways = (arrow: Arrow) => arrow === "ArrowLeft" || arrow === "ArrowRight"

/** Pure: how far on an arrow goes in a list of so many columns. */
export function stepOf(arrow: Arrow, columns: number): number {
	const by = sideways(arrow) ? 1 : columns
	return arrow === "ArrowUp" || arrow === "ArrowLeft" ? -by : by
}

const within = (node: Element) => [...node.querySelectorAll<HTMLElement>("[data-opens-beside]")]

/** In the Plan's grid Left and Right go to the nearest day with a recipe, at the same height. */
function acrossDays(days: Element, from: HTMLElement, by: number) {
	const columns = [...days.children]
	const here = columns.findIndex((column) => column.contains(from))
	const height = within(columns[here] as Element).indexOf(from)
	for (let at = here + by; at in columns; at += by) {
		const day = within(columns[at] as Element)
		if (day.length) return day[Math.min(height, day.length - 1)]
	}
}

/** The recipe the arrow leads to: from the one that has the focus, or else the one that is open. With
 *  neither in the list the first is next. */
function leadsTo(arrow: Arrow): HTMLElement | undefined {
	const recipes = [...document.querySelectorAll<HTMLElement>(RECIPES)]
	const focused = recipes.indexOf(document.activeElement as HTMLElement)
	const nth = focused >= 0 ? focused : recipes.findIndex((recipe) => recipe.ariaCurrent === "true")
	const from = recipes[nth]
	if (!from) return stepOf(arrow, 1) > 0 ? recipes[0] : undefined
	const days = from.closest("[data-days]")
	if (days && sideways(arrow)) return acrossDays(days, from, stepOf(arrow, 1))
	return recipes[nth + stepOf(arrow, columnsOf(from))]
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
