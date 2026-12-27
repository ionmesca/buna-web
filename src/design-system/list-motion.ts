// What ListMotion (components/ListMotion.tsx) does to the page. A list's rows change in one commit;
// this shows it. Rows are measured where they stand on screen just before the change and just after
// it, and only transform, clip and opacity play the difference, so a list is laid out once however
// much moves, and a row that was already moving goes on from where it is.
//
//   leaving    the row's own node, out of the list and out of the accessibility tree at once, folds
//              shut while the rows under it slide over it
//   arriving   the same, the other way round
//   staying    slides from where it was
//   moving     (out of its old order) crosses the others on the page's own ground
//   in a grid  a card fades where it stands, and so does one that takes another row and column
//
// Nothing outside the window is animated. A change nobody can see (above or below) plays nothing, so
// the browser's own scroll anchoring holds the page still. What stands around the list: list-card.ts.

import { cardOf, hug, inPlace, surroundings } from "./list-card"
import {
	across,
	type Before,
	frame,
	ITEM,
	inView,
	isHeading,
	LIST,
	type ListLayout,
	movers,
	OPEN,
	runs,
	SHUT,
	type Spot,
	seam,
	spotOf,
} from "./list-spots"
import { prefersReducedMotion, settleMs } from "./motion"
import { durations } from "./tokens/tokens.gen"

const CONTROLS = "a[href], button:not([disabled]), input:not([disabled]), [tabindex='0']"
/** A menu, a sheet or a toast: what is pressed there may be about the row it came from. */
const OVERLAY = "[popover]"
const controlsOf = (node: Element) =>
	[
		...(node.matches(CONTROLS) ? [node as HTMLElement] : []),
		...node.querySelectorAll<HTMLElement>(CONTROLS),
	].filter((control) => control.getClientRects().length > 0)

export class ListMover {
	#box: HTMLElement
	/** Holds the rows on their way out; last in the box, so nothing finds them before the live ones. */
	#leaving: HTMLElement
	/** Those rows, and the key each one stood under. */
	#ghosts = new Map<string, { node: HTMLElement; under: string | undefined }>()
	#running = new Map<HTMLElement, Animation>()
	#current: Before["current"] = null
	#watch = 0
	#swaps = 0
	#gone = new AbortController()

	constructor(box: HTMLElement, leaving: HTMLElement) {
		this.#box = box
		this.#leaving = leaving
		const { signal } = this.#gone
		box.addEventListener("pointercancel", this.#forget, { signal })
		for (const type of ["focusin", "pointerdown"])
			document.addEventListener(type, this.#note, { signal, capture: true })
	}

	/** Remembers the control in use, so that focus has somewhere to go when its row leaves; none is
	 *  once the person has gone on to another part of the page. */
	#note = (event: Event) => {
		const target = event.target as Element
		if (!this.#box.contains(target)) return target.closest(OVERLAY) ? undefined : this.#forget()
		let item = target.closest(`[${ITEM}]`)
		while (item && !this.#owns(item)) item = item.parentElement?.closest(`[${ITEM}]`) ?? null
		if (!item) return
		const control = controlsOf(item).findIndex((node) => node.contains(target))
		this.#current = {
			key: item.getAttribute(ITEM) as string,
			control: Math.max(0, control),
			ring: event.type === "focusin" && target.matches(":focus-visible"),
		}
	}

	#forget = () => {
		cancelAnimationFrame(this.#watch)
		this.#current = null
	}

	#owns = (item: Element) => item.closest(`[${LIST}]`) === this.#box

	#flow(): Spot[] {
		const nodes = this.#box.querySelectorAll<HTMLElement>(`[${ITEM}]`)
		return Array.from(nodes)
			.filter(this.#owns)
			.map((node) => spotOf(node, node.getAttribute(ITEM) as string, this.#running.has(node)))
	}

	/** Just before the change: where everything is, wherever it is on its way to. A row still leaving
	 *  keeps its place among the others, so it can turn round, or go on to a new resting place. */
	measure(): Before {
		const flow = this.#flow()
		for (const [key, { node, under }] of this.#ghosts) {
			const at = under === undefined ? 0 : flow.findIndex((spot) => spot.key === under) + 1
			flow.splice(at, 0, spotOf(node, key, true))
		}
		const moving = this.#running.size > 0
		return { flow, current: this.#current, moving, ...surroundings(this.#box) }
	}

	/** Just after the change: plays from there to here. */
	play(before: Before, layout: ListLayout) {
		const { flow, current, moving } = before
		const card = cardOf(this.#box)
		for (const node of [card, ...flow.map((spot) => spot.node)]) if (node) this.#stop(node)
		// First, for it can move the page: everything after it is measured where it will be seen.
		if (card && !prefersReducedMotion())
			hug(card, before, (frames) => this.#run(card, frames, "move"))
		const old = inPlace(before, this.#box)
		const now = this.#flow()
		const was = new Map(old.map((spot) => [spot.key, spot]))
		const is = new Map(now.map((spot) => [spot.key, spot]))
		const left = old.filter((spot) => !is.has(spot.key))
		for (const key of [...this.#ghosts.keys()]) if (is.has(key)) this.#bury(key)
		const heir = this.#heirOf(current, old, is)
		if (heir && current) this.#passFocus(heir, current)
		if (prefersReducedMotion()) {
			this.#clear()
			for (const spot of now)
				if (!was.has(spot.key) && inView(spot)) this.#run(spot.node, [{ opacity: 0 }, {}], "fade")
			return
		}
		const both = (flow: Spot[], other: Map<string, Spot>) =>
			flow.flatMap((spot) => (other.has(spot.key) ? [spot.key] : []))
		const moved = movers(both(old, is), both(now, was))
		const changed = [...left, ...now.filter((s) => !was.has(s.key) || moved.has(s.key))]
		const seen = changed.some(inView) || old.some((spot) => moved.has(spot.key) && inView(spot))
		// A change out of sight: whatever is in sight stays where the browser holds it.
		if (!seen && !moving) return
		for (const spot of now) {
			const from = was.get(spot.key)
			if (!from || !(inView(from) || inView(spot))) continue
			if (layout === "grid" && across(from, spot)) this.#swap(from, spot)
			else this.#slide(from, spot, moved.has(spot.key))
		}
		if (layout === "grid") {
			for (const spot of left) if (inView(spot)) this.#fadeOut(spot)
			for (const spot of now) if (!was.has(spot.key) && inView(spot)) this.#fadeIn(spot)
			return
		}
		const settled = (spot: Spot) => was.has(spot.key) && is.has(spot.key) && !moved.has(spot.key)
		for (const run of runs(old, settled)) {
			const to = seam(run, is)
			for (const spot of run.items)
				if (!is.has(spot.key) && inView(spot)) this.#fold(spot, to, run.prev?.key)
		}
		for (const run of runs(now, settled)) {
			const at = seam(run, was)
			for (const spot of run.items) if (!was.has(spot.key) && inView(spot)) this.#unfold(spot, at)
		}
	}

	/** Everything where it belongs, at once. */
	settle() {
		for (const node of [...this.#running.keys()]) this.#stop(node)
		this.#clear()
	}

	destroy() {
		this.#gone.abort()
		this.#forget()
		this.settle()
	}

	#clear() {
		for (const [key] of [...this.#ghosts]) this.#bury(key)
	}

	#bury(key: string) {
		const ghost = this.#ghosts.get(key)
		if (!ghost) return
		this.#ghosts.delete(key)
		this.#stop(ghost.node)
		ghost.node.remove()
	}

	#stop(node: HTMLElement) {
		this.#running.get(node)?.cancel()
		this.#running.delete(node)
		delete node.dataset.listMoving
	}

	#run(node: HTMLElement, frames: Keyframe[], pace: "fade" | "move", done?: () => void) {
		this.#stop(node)
		const move = pace === "move"
		const animation = node.animate(frames, {
			duration: move ? settleMs("snappy-selection") : durations.press,
			easing: move ? getComputedStyle(this.#box).getPropertyValue("--ease-snappy") : "ease-out",
		})
		this.#running.set(node, animation)
		animation.onfinish = () => {
			if (this.#running.get(node) !== animation) return
			this.#stop(node)
			done?.()
		}
	}

	#slide(from: Spot, to: Spot, crossing: boolean) {
		const x = from.left - to.left
		const y = from.top - to.top
		const whole = from.shown === 1 && from.opacity === 1
		if (whole && Math.abs(x) < 0.5 && Math.abs(y) < 0.5) return
		this.#run(to.node, [frame(x, y, from), frame(0, 0, OPEN, from.shown < 1)], "move")
		if (crossing) to.node.dataset.listMoving = ""
	}

	/** Off where it stood, and on where it stands now. */
	#swap(from: Spot, to: Spot) {
		if (inView(from)) this.#fadeOut({ ...from, key: `${from.key} ${this.#swaps++}` })
		if (inView(to)) this.#fadeIn(to)
	}

	#unfold(to: Spot, seamTop: number) {
		this.#run(to.node, [frame(0, seamTop - to.top, SHUT), frame(0, 0, OPEN, true)], "move")
	}

	#fold(spot: Spot, seamTop: number, under: string | undefined) {
		const node = this.#keep(spot, under)
		const frames = [frame(0, 0, spot, true), frame(0, seamTop - spot.top, SHUT)]
		this.#run(node, frames, "move", () => this.#bury(spot.key))
	}

	#fadeIn(to: Spot) {
		const scale = getComputedStyle(this.#box).getPropertyValue("--press-scale")
		this.#run(
			to.node,
			[
				{ opacity: 0, scale },
				{ opacity: 1, scale: 1 },
			],
			"move",
		)
	}

	#fadeOut(spot: Spot) {
		const node = this.#keep(spot, undefined)
		const scale = getComputedStyle(this.#box).getPropertyValue("--press-scale")
		const frames = [{ opacity: spot.opacity }, { opacity: 0, scale }]
		this.#run(node, frames, "fade", () => this.#bury(spot.key))
	}

	/** Puts a row React has let go of back on the page, where it stood, for its way out only. */
	#keep(spot: Spot, under: string | undefined): HTMLElement {
		this.#bury(spot.key)
		// A node that lives on under another key leaves a copy.
		const node = spot.node.isConnected ? (spot.node.cloneNode(true) as HTMLElement) : spot.node
		node.removeAttribute(ITEM)
		for (const named of [node, ...node.querySelectorAll("[id]")]) named.removeAttribute("id")
		const { left, top } = this.#leaving.getBoundingClientRect()
		Object.assign(node.style, {
			position: "absolute",
			boxSizing: "border-box",
			margin: "0",
			left: `${spot.left - left}px`,
			top: `${spot.top - top}px`,
			width: `${spot.width}px`,
			height: `${spot.height}px`,
		})
		this.#leaving.append(node)
		this.#ghosts.set(spot.key, { node, under })
		return node
	}

	/** The row that takes over from the one in use, when that one left: the next, else the one before. */
	#heirOf(current: Before["current"], old: Spot[], is: Map<string, Spot>) {
		if (!current || is.has(current.key)) return null
		const at = old.findIndex((spot) => spot.key === current.key)
		if (at < 0) return null
		const stayed = (spot: Spot) => is.has(spot.key) && !isHeading(spot.key)
		const next = old.slice(at + 1).find(stayed) ?? old.slice(0, at).findLast(stayed)
		return next?.node ?? this.#box
	}

	/** Focus goes to the heir only once it has nowhere to be: the menu that removed the row may still
	 *  be closing, and hands focus back to a control that is gone. After a tap or a click it comes
	 *  without its ring. */
	#passFocus(heir: HTMLElement, { control, ring }: NonNullable<Before["current"]>) {
		cancelAnimationFrame(this.#watch)
		const until = performance.now() + 1000
		const look = () => {
			const held = document.activeElement
			if (!held || held === document.body || this.#leaving.contains(held)) {
				const controls = heir === this.#box ? [heir] : controlsOf(heir)
				controls[Math.min(control, controls.length - 1)]?.focus({
					preventScroll: true,
					focusVisible: ring,
				} as FocusOptions)
			} else if (performance.now() < until) this.#watch = requestAnimationFrame(look)
		}
		look()
	}
}
