// The one motion of a list (native's `withAnimation(.snappy(0.3))` around every change to one): a row
// that is added, removed, moved to another section or cleared never snaps. Wrap the whole list, with
// its headings and dividers, and give each part `listItem(key)`:
//
//     <ListMotion order={rows.map((row) => row.key)}>
//       <h2 {...listItem("#produce")}>…</h2>
//       <ul>{rows.map((row) => <li key={row.key} {...listItem(row.key)}>…</li>)}</ul>
//     </ListMotion>
//
// It moves only when `order` changes, so the first paint, a tick and a resize never do. The rows
// themselves change in one commit: a row that left is gone for the keyboard and a screen reader at
// once, and only its picture folds away (list-motion.ts). Focus that would be lost goes to the row
// that took its place. Rows cost nothing at rest: no listener, observer or component of their own.
// A sheet or menu that belongs to a row finishes closing after the row has gone (Outlive).
import { Component, createRef, type ReactNode } from "react"
import { cn } from "../cn"
import { ListMover } from "../list-motion"
import { type Before, CARD, ITEM, LIST, type ListLayout } from "../list-spots"
import { OverlayHome } from "../presence"

export interface ListMotionProps {
	/** What is where: a row's key, with its section when that can change while the order does not. */
	order: readonly string[]
	/** The question the list answers (a search, a filter, a view). A new one is another list, so it
	 *  appears at once. */
	scope?: string
	layout?: ListLayout
	className?: string
	children: ReactNode
}

/** Marks a part of the list that moves with it. A heading's or a divider's key starts with "#". */
export const listItem = (key: string) => ({ [ITEM]: key })

/** Marks the card a list fills, so that its edge goes with the rows instead of ahead of them. */
export const listCard = { [CARD]: "" }

const same = (a: readonly string[], b: readonly string[]) =>
	a.length === b.length && a.every((key, index) => key === b[index])

/** Two parts under one key would each be played from the other's place. While developing and in every
 *  browser test and story, that is an error; the page itself goes on. */
function refuseTwins(box: HTMLElement | null) {
	const seen = new Set<string | null>()
	for (const node of box?.querySelectorAll(`[${ITEM}]`) ?? []) {
		if (node.closest(`[${LIST}]`) !== box) continue
		const key = node.getAttribute(ITEM)
		if (seen.has(key)) reportError(new Error(`ListMotion: two parts are named "${key}"`))
		seen.add(key)
	}
}

// A class, because only `getSnapshotBeforeUpdate` sees the page after React knows of a change and
// before it makes it.
export class ListMotion extends Component<ListMotionProps> {
	#box = createRef<HTMLDivElement>()
	#leaving = createRef<HTMLDivElement>()
	#mover: ListMover | null = null

	override componentDidMount() {
		if (this.#box.current && this.#leaving.current)
			this.#mover = new ListMover(this.#box.current, this.#leaving.current)
		if (import.meta.env.DEV) refuseTwins(this.#box.current)
	}

	override componentWillUnmount() {
		this.#mover?.destroy()
		this.#mover = null
	}

	override getSnapshotBeforeUpdate(prev: ListMotionProps): Before | null {
		if (prev.scope !== this.props.scope) this.#mover?.settle()
		else if (!same(prev.order, this.props.order)) return this.#mover?.measure() ?? null
		return null
	}

	override componentDidUpdate(prev: ListMotionProps, _state: unknown, before: Before | null) {
		if (import.meta.env.DEV && !same(prev.order, this.props.order)) refuseTwins(this.#box.current)
		if (before) this.#mover?.play(before, this.props.layout ?? "column")
	}

	override render() {
		return (
			<div
				ref={this.#box}
				tabIndex={-1}
				{...{ [LIST]: "" }}
				className={cn("relative outline-none", this.props.className)}
			>
				<OverlayHome>{this.props.children}</OverlayHome>
				<div
					ref={this.#leaving}
					aria-hidden="true"
					inert
					data-list-leaving=""
					className="pointer-events-none absolute inset-0 list-none"
				/>
			</div>
		)
	}
}
