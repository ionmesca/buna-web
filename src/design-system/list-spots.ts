// Where the rows of a moving list stand and which of them moved: the measuring and the arithmetic
// behind list-motion.ts, which plays the difference.

/** The attribute a row, a heading or a divider wears. A heading's key starts with "#": it is never
 *  the one that moved, and focus never lands on it. */
export const ITEM = "data-list-item"
/** A whole list. A list can stand inside another's part (a panel of chips): each moves its own. */
export const LIST = "data-list-motion"
/** A card that holds a list and is as tall as it: its edge goes with the rows. */
export const CARD = "data-list-card"
export const isHeading = (key: string) => key.startsWith("#")

/** column: rows under each other. grid: cards side by side: one slides along its row or its column,
 *  and fades from its old place to its new one where the way there is across the others. */
export type ListLayout = "column" | "grid"

/** Where something stands on screen, as the person sees it now. */
export interface Spot {
	key: string
	node: HTMLElement
	left: number
	top: number
	width: number
	/** Unfolded. */
	height: number
	/** 1 is unfolded, 0 is folded shut. */
	shown: number
	opacity: number
}

export interface Before {
	flow: Spot[]
	/** The last change is still under way. */
	moving: boolean
	/** The row that had focus, or was pressed, last, and whether its focus ring showed. */
	current: { key: string; control: number; ring: boolean } | null
	/** The list's own corner. */
	left: number
	top: number
	/** The card around it (CARD): its height, and how far down the page around that is scrolled. */
	card: { height: number; page: Element | null; scrolled: number } | null
}

/** Whether it stands in another row and another column than it did: by its middle, which stays where
 *  it is while a card grows into its place. */
export const across = (from: Spot, to: Spot) =>
	Math.abs(from.left + from.width / 2 - to.left - to.width / 2) > 1 &&
	Math.abs(from.top + from.height / 2 - to.top - to.height / 2) > 1

const FOLD = /inset\(0(?:px)? 0(?:px)? ([\d.]+)%/

export function spotOf(node: HTMLElement, key: string, moving: boolean): Spot {
	const { left, top, width, height } = node.getBoundingClientRect()
	if (!moving) return { key, node, left, top, width, height, shown: 1, opacity: 1 }
	const style = getComputedStyle(node)
	const folded = FOLD.exec(style.clipPath)?.[1]
	const shown = folded === undefined ? 1 : Math.max(0, 1 - Number(folded) / 100)
	return { key, node, left, top, width, height, shown, opacity: Number(style.opacity) }
}

export const OPEN = { shown: 1, opacity: 1 }
export const SHUT = { shown: 0, opacity: 0 }

/** A clip runs only between two clips. A row that is not folding has none, so its focus ring and the
 *  shadow of its card stay whole. */
export function frame(
	x: number,
	y: number,
	{ shown, opacity }: { shown: number; opacity: number },
	folding = shown < 1,
): Keyframe {
	return {
		transform: `translate(${x}px, ${y}px)`,
		clipPath: folding ? `inset(0px 0px ${(1 - shown) * 100}% 0px)` : "none",
		opacity,
	}
}

const bottomOf = (spot: Spot) => spot.top + spot.height * spot.shown
export const inView = (spot: Spot) => bottomOf(spot) > 0 && spot.top < window.innerHeight

/** The rows that changed places among those that stayed: the fewest that explain the new order. */
export function movers(before: string[], after: string[]): Set<string> {
	let start = 0
	while (start < after.length && before[start] === after[start]) start++
	if (start === after.length) return new Set()
	let end = after.length
	while (end > start && before[end - 1] === after[end - 1]) end--
	const was = new Map(before.map((key, index) => [key, index]))
	const span = after.slice(start, end)
	// Longest run still in order, headings first: a row passes a heading, never the other way round.
	const best: number[] = []
	const from: number[] = []
	let last = 0
	for (const [i, key] of span.entries()) {
		best[i] = 0
		from[i] = -1
		for (let j = 0; j < i; j++) {
			if ((was.get(span[j] as string) ?? 0) > (was.get(key) ?? 0)) continue
			if ((best[j] as number) <= (best[i] as number)) continue
			best[i] = best[j] as number
			from[i] = j
		}
		best[i] = (best[i] as number) + (isHeading(key) ? span.length : 1)
		if ((best[i] as number) > (best[last] as number)) last = i
	}
	const moved = new Set(span)
	for (let i = last; i >= 0; i = from[i] as number) moved.delete(span[i] as string)
	return moved
}

/** Each run of `flow` that `isAnchor` does not hold, with what stands before and after it. */
export function runs(flow: Spot[], isAnchor: (spot: Spot) => boolean) {
	const found: Array<{ items: Spot[]; prev?: Spot; next?: Spot }> = []
	let prev: Spot | undefined
	let items: Spot[] = []
	for (const spot of flow) {
		if (!isAnchor(spot)) {
			items.push(spot)
			continue
		}
		if (items.length) found.push({ items, prev, next: spot })
		items = []
		prev = spot
	}
	if (items.length) found.push({ items, prev })
	return found
}

/** Where a run folds to (or opens from) in the other arrangement. */
export function seam(run: ReturnType<typeof runs>[number], other: Map<string, Spot>): number {
	const first = run.items[0] as Spot
	const last = run.items.at(-1) as Spot
	const prev = run.prev && other.get(run.prev.key)
	if (run.prev && prev) return first.top + prev.top - run.prev.top
	const next = run.next && other.get(run.next.key)
	if (run.next && next) return next.top - (run.next.top - bottomOf(last))
	return first.top
}
