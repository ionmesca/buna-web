// What stands around a moving list, for list-motion.ts: the card it fills, the page that scrolls it and
// the other list it may be a part of (the pantry's chips, in a card, under the groceries).
import { type Before, CARD, LIST, type Spot } from "./list-spots"

export const cardOf = (box: Element) => box.closest<HTMLElement>(`[${CARD}]`)

/** Just before a change: where the list and its card stand. */
export function surroundings(box: Element): Pick<Before, "left" | "top" | "card"> {
	const { left, top } = box.getBoundingClientRect()
	const card = cardOf(box)
	if (!card) return { left, top, card: null }
	let page = card.parentElement
	while (page && page.scrollTop === 0) page = page.parentElement
	return { left, top, card: { height: card.offsetHeight, page, scrolled: page?.scrollTop ?? 0 } }
}

/** Where the rows were, had the list around this one not moved it. */
export function inPlace({ flow, left, top }: Before, box: Element): Spot[] {
	if (!box.parentElement?.closest(`[${LIST}]`)) return flow
	const now = box.getBoundingClientRect()
	const x = now.left - left
	const y = now.top - top
	return flow.map((spot) => ({ ...spot, left: spot.left + x, top: spot.top + y }))
}

/** The card's edge goes with the rows, from where it was to where it belongs. At the end of a page, a
 *  card that is suddenly shorter pulls the page along: that is put back, so the two go together. */
export function hug(card: HTMLElement, { card: was }: Before, run: (frames: Keyframe[]) => void) {
	const height = card.offsetHeight
	const { top, bottom } = card.getBoundingClientRect()
	if (!was || height === was.height || bottom < 0 || top > window.innerHeight) return
	run([{ height: `${was.height}px` }, { height: `${height}px` }])
	if (was.page) was.page.scrollTop = was.scrolled
}
