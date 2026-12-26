// How a list makes room for the card beside it (ListDetail.tsx). One clock and one curve: the card
// slides in from the window's edge while the page takes its new width at once, underneath. What the
// page holds goes to its new place in one of three ways, so nothing on it jumps:
//   - rows stay where they are, and what stands at their end (`data-end`) slides along with the edge;
//   - cards in a grid change columns, which no card can do by moving, so the grid fades from the old to
//     the new, except the card that was pressed: it glides, and keeps its height on the screen;
//   - everything else stands still.
// Only `transform`, `translate` and `opacity` move, so the page is laid out once and never again on
// the way. A change of mind on the way starts from wherever things are.
import { ITEM } from "@/design-system/list-spots"
import { PAGE_SCROLLER } from "./scroll-place"

const CARDS = "[data-cards]"
/** In a page of cards, the parts that take other columns or another place. */
const REFLOWS = `${CARDS} > [${ITEM}], [data-rail], h2`

/** Where everything stood before the change. */
export interface Standing {
	page: HTMLElement
	list: HTMLElement
	scroller: HTMLElement
	width: number
	scroll: number
	/** Row ends and header ends, by name. */
	ends: Map<string, DOMRect>
	/** Cards in view, by recipe. */
	cards: Map<string, DOMRect>
	/** A page of cards as it looked, to fade out. */
	picture: HTMLElement | null
	/** How much of the page's cards showed, and of the older picture under them: 1 and 0 at rest. */
	shown: number
	under: number
}

/** What is on its way on a page. */
const moves = new WeakMap<HTMLElement, Animation[]>()

const opacity = (node: Element | null | undefined) =>
	node ? Number(getComputedStyle(node).opacity) : 0

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches

/** A time token in milliseconds. The build writes the tokens' `350ms` as `.35s`. */
export function milliseconds(time: string) {
	const value = Number.parseFloat(time)
	return time.trim().endsWith("ms") ? value : value * 1000
}

/** The slide's length and curve, from the tokens (the sheets' own). Read once, before the first change
 *  (`standing`): in the middle of one, reading any style lays the page out. With Reduce Motion on the
 *  tokens are shorter and nothing slides, so those are never kept. */
const paces = new Map<string, KeyframeAnimationOptions>()
const PACE = { duration: 350, easing: "ease-out" }
function pace(leaving = false) {
	const name = leaving ? "--dur-sheet-exit" : "--dur-sheet"
	const known = paces.get(name)
	if (known) return known
	if (still()) return PACE
	const root = getComputedStyle(document.documentElement)
	const duration = milliseconds(root.getPropertyValue(name))
	const easing = root.getPropertyValue("--ease-drawer").trim()
	if (!duration || !easing) return PACE
	paces.set(name, { duration, easing })
	return { duration, easing }
}

function inView(page: HTMLElement) {
	const { top, bottom } = page.getBoundingClientRect()
	return (rect: DOMRect) => rect.width > 0 && rect.bottom > top && rect.top < bottom
}

/** The things at the ends of rows, each named by its kind and its number down the page. */
function endsOf(list: HTMLElement) {
	const seen = new Map<string, number>()
	return [...list.querySelectorAll<HTMLElement>("[data-end]")].map((node) => {
		const kind = node.dataset.end ?? ""
		const nth = seen.get(kind) ?? 0
		seen.set(kind, nth + 1)
		return [`${kind} ${nth}`, node] as const
	})
}

const cardsOf = (list: HTMLElement) =>
	[...list.querySelectorAll<HTMLElement>(`${CARDS} > [${ITEM}]`)].map(
		(node) => [node.getAttribute(ITEM) ?? "", node] as const,
	)

function rectsInView(parts: (readonly [string, HTMLElement])[], page: HTMLElement) {
	const seen = inView(page)
	return new Map(
		parts
			.map(([name, node]) => [name, node.getBoundingClientRect()] as const)
			.filter(([, rect]) => seen(rect)),
	)
}

/** The page of cards as it looks now, inert and nameless, to lie under the new one. Only what shows
 *  is drawn again: a card out of view is an empty box of its height. */
function pictureOf(list: HTMLElement, scroller: HTMLElement, page: HTMLElement) {
	const picture = document.createElement("div")
	picture.inert = true
	picture.ariaHidden = "true"
	picture.dataset.oldPage = ""
	picture.className = "@container/main"
	picture.style.width = `${scroller.clientWidth}px`
	picture.append(list.cloneNode(true))
	const seen = inView(page)
	const copies = cardsOf(picture)
	for (const [nth, [, card]] of cardsOf(list).entries()) {
		const rect = card.getBoundingClientRect()
		const copy = copies[nth]?.[1]
		if (!copy || seen(rect)) continue
		copy.replaceChildren()
		copy.style.height = `${rect.height}px`
	}
	// Its columns too: they follow from what stands beside the page, which is about to change.
	const grids = list.querySelectorAll(CARDS)
	for (const [nth, grid] of picture.querySelectorAll<HTMLElement>(CARDS).entries())
		if (grids[nth])
			grid.style.gridTemplateColumns = getComputedStyle(grids[nth]).gridTemplateColumns
	for (const node of picture.querySelectorAll("[id]")) node.removeAttribute("id")
	return picture
}

export function standing(page: HTMLElement, list: HTMLElement): Standing | null {
	const scroller = page.querySelector<HTMLElement>(PAGE_SCROLLER)
	// A list nobody sees (its room is kept, hidden) has nowhere to move from.
	if (!scroller || !list.firstElementChild?.checkVisibility()) return null
	pace()
	pace(true)
	const cards = cardsOf(list)
	const fades = moves.get(page)?.find((move) => move.id === FADE)
	return {
		page,
		list,
		scroller,
		width: page.offsetWidth,
		scroll: scroller.scrollTop,
		ends: rectsInView(endsOf(list), page),
		cards: rectsInView(cards, page),
		picture: cards.length && !still() ? pictureOf(list, scroller, page) : null,
		shown: fades ? opacity((fades.effect as KeyframeEffect).target) : 1,
		under: opacity(page.querySelector("[data-old-page]")),
	}
}

/** Where a list stood before a detail opened, and where opening it put it: closing it puts the list
 *  back, unless it was scrolled in between. */
const scrolled = new WeakMap<HTMLElement, { from: number; to: number }>()

/** Keeps the pressed card at its height on the screen, whatever row it is in now. */
function keepHeight(stood: Standing, at: string | undefined, opens: boolean) {
	const { list, scroller, scroll } = stood
	const was = stood.cards.get(at ?? "")
	const card = was && cardsOf(list).find(([id]) => id === at)?.[1]
	if (was && card) scroller.scrollTop += card.getBoundingClientRect().top - was.top
	if (opens) return void scrolled.set(list, { from: scroll, to: scroller.scrollTop })
	const before = scrolled.get(list)
	scrolled.delete(list)
	if (before && Math.abs(before.to - scroll) < 2) scroller.scrollTop = before.from
}

/** A card from its old place and size to its new one, over the others. */
function glide(node: HTMLElement, was: DOMRect, timing: KeyframeAnimationOptions) {
	const is = node.getBoundingClientRect()
	const transform = `translate(${was.left - is.left}px, ${was.top - is.top}px) scale(${was.width / is.width})`
	const over = { transformOrigin: "0 0", zIndex: 1 }
	return node.animate([{ transform, ...over }, over], timing)
}

const FADE = "fade"

/** The grid fades from the old to the new; the pressed card glides over both. */
function changeColumns(stood: Standing, at: string | undefined, timing: KeyframeAnimationOptions) {
	const { page, list, picture, shown, under } = stood
	if (!picture) return []
	const total = Number(timing.duration)
	const was = stood.cards.get(at ?? "")
	if (was)
		for (const node of picture.querySelectorAll<HTMLElement>(`[${ITEM}="${CSS.escape(at ?? "")}"]`))
			node.style.visibility = "hidden"
	picture.scrollTop = stood.scroll
	const goes = { duration: total * 0.35, fill: "forwards" } as const
	const gone = () => picture.remove()
	picture.animate({ opacity: [shown, 0] }, goes).finished.then(gone, gone)
	const seen = inView(page)
	// Turned round on the way, the grid that was going is the one that comes: it is still half there.
	const comes = under > 0 ? { opacity: [under, 1] } : { opacity: [0, 0, 1], offset: [0, 0.35, 1] }
	return [...list.querySelectorAll<HTMLElement>(REFLOWS)]
		.filter((node) => seen(node.getBoundingClientRect()))
		.map((node) =>
			was && node.getAttribute(ITEM) === at
				? glide(node, was, timing)
				: node.animate(comes, { duration: total * 0.65, id: FADE }),
		)
}

/** After the change: the page has its new width, and moves there from where it stood. */
export function makeRoom(stood: Standing, { opens, at }: { opens: boolean; at?: string }) {
	const { page, list, scroller, picture } = stood
	// What was still on its way stops: where it stood is known, and its own new place must be too.
	for (const move of moves.get(page) ?? []) move.cancel()
	moves.delete(page)
	// All that changes the page is in place before the first measure, so it is laid out once.
	if (picture) {
		for (const old of page.querySelectorAll("[data-old-page]")) old.remove()
		page.prepend(picture)
	}
	const timing = pace(!opens)
	const table = page.parentElement as HTMLElement
	const stays = still()
	// The table under the page's new edge is the page's old ground until the card covers it.
	if (!stays) table.dataset.moving = opens ? "opens" : "closes"
	const gave = stood.width - page.offsetWidth
	if (gave) keepHeight(stood, at, opens)
	// In a narrow window the detail covers the page, which keeps its width: nothing in it moves.
	if (!gave || stays) {
		picture?.remove()
		delete table.dataset.moving
		return
	}
	// What still stands past the page's new edge shows until the card covers it (shell.css).
	scroller.style.setProperty("--gave", `${Math.max(0, gave)}px`)
	const token = String(performance.now())
	table.dataset.move = token
	setTimeout(() => {
		if (table.dataset.move !== token) return
		delete table.dataset.moving
		delete table.dataset.move
		moves.delete(page)
	}, Number(timing.duration))
	const ends = endsOf(list).flatMap(([name, node]) => {
		const x = (stood.ends.get(name)?.right ?? 0) - node.getBoundingClientRect().right
		if (!stood.ends.has(name) || Math.abs(x) <= 0.5) return []
		return node.animate({ translate: [`${x}px 0`, "0 0"] }, timing)
	})
	moves.set(page, [...changeColumns(stood, at, timing), ...ends])
}

/** The card's far end: past the window's edge, with the strip of table it carries at its side. */
const AWAY = "calc(100% + 1.5rem) 0"

/** The slide each card is on. Asking the card itself (`getAnimations`) lays the page out first. */
const slides = new WeakMap<HTMLElement, Animation>()

/** Where the card is now, if it is on its way; it stops there. */
function stopped(card: HTMLElement) {
	const slide = slides.get(card)
	if (!slide) return null
	const at = slide.playState === "running" ? getComputedStyle(card).translate : null
	slide.cancel()
	slides.delete(card)
	return at === "none" ? "0 0" : at
}

export function arrive(card: HTMLElement) {
	const from = stopped(card) ?? AWAY
	if (!still()) slides.set(card, card.animate({ translate: [from, "0 0"] }, pace()))
}

export function leave(card: HTMLElement, gone: () => void) {
	const from = stopped(card) ?? "0 0"
	// No motion asked for, or no table to leave: a phone turned upright has none.
	if (still() || !card.closest(".table-cards")) return gone()
	const slide = card.animate({ translate: [from, AWAY] }, { ...pace(true), fill: "forwards" })
	slides.set(card, slide)
	// Turned round on the way, it stays.
	slide.finished.then(gone, () => {})
}
