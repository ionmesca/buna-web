// The dishes on offer as a finger moves them: a plate rolls along the table, turning as far as it travels,
// and a photo slides. The next one is always cut by the page's edge, so there is more to see. A spring takes
// them to the nearest when the finger lets go. They go round: after the last comes the first.
import { prefersReducedMotion } from "@/design-system/motion"

/** `at` in a round of `count`. */
export const roundTo = (at: number, count: number) => ((at % count) + count) % count

/** How far a dish stands from the middle, the short way round. */
export const offsetOf = (index: number, at: number, count: number) =>
	roundTo(index - at + count / 2, count) - count / 2

/** Where a finger that let go leads: on from where it is by its speed, and at least one on for a flick. */
export function restAt({ at, from, speed }: { at: number; from: number; speed: number }) {
	const thrown = Math.max(-1.4, Math.min(1.4, speed * 0.16))
	const to = Math.round(at + thrown)
	return to === Math.round(from) && Math.abs(speed) > 1.4 ? to + Math.sign(speed) : to
}

/** A soft one brings them in, a firm one follows a press or a finger. */
const SPRING = { arrive: { k: 26, c: 8.6 }, follow: { k: 120, c: 19 } } as const

/** One moment of the spring, in four small steps so a slow frame never shakes it. */
export function settle(
	{ at, speed }: { at: number; speed: number },
	to: number,
	seconds: number,
	{ k, c }: { k: number; c: number },
) {
	let [x, v] = [at, speed]
	for (let step = 0; step < 4; step += 1) {
		v += ((-k * (x - to) - c * v) * seconds) / 4
		x += (v * seconds) / 4
	}
	return { at: x, speed: v }
}

/** How much smaller the ones at the side are. */
const SIDE = { plate: 0.8, photo: 0.88 } as const
/** Degrees a plate turns for each of its own radius it travels: a wheel would be 57, a plate slips. */
const TURN = 32
/** A press that moved less than this chose what it is on. */
const PRESS = 6

interface Drag {
	x: number
	lastX: number
	lastAt: number
	from: number
	speed: number
	moved: number
}

export interface RollOptions {
	/** The dishes roll; otherwise they are photos, and slide. */
	plates: boolean
	/** The one in the middle. */
	at: number
	/** From how many before it they come rolling in. */
	from: number
	/** Another one came to the middle, from the right (1) or the left (-1). */
	onShown(index: number, way: 1 | -1): void
}

export class Roll {
	#wheel: HTMLElement
	#dishes: HTMLElement[]
	#options: RollOptions
	#now = { at: 0, speed: 0 }
	#to = 0
	#shown = 0
	#spring: { k: number; c: number } = SPRING.follow
	#drag: Drag | null = null
	#coming = false
	#frame = 0
	#last = 0
	#wheeled = 0
	#size = 1
	#gap = 1
	#sizes: ResizeObserver
	#off = new AbortController()

	constructor(wheel: HTMLElement, options: RollOptions) {
		this.#wheel = wheel
		this.#dishes = [...wheel.children] as HTMLElement[]
		this.#options = options
		const on = { signal: this.#off.signal }
		wheel.addEventListener("pointerdown", (event) => this.#down(event), on)
		wheel.addEventListener("pointermove", (event) => this.#move(event), on)
		wheel.addEventListener("pointerup", (event) => this.#up(event), on)
		wheel.addEventListener("pointercancel", (event) => this.#up(event), on)
		wheel.addEventListener("wheel", (event) => this.#scroll(event), { ...on, passive: false })
		this.#shown = this.#to = this.#now.at = options.at
		this.#sizes = new ResizeObserver(() => this.#measure())
		this.#sizes.observe(wheel)
		if (!prefersReducedMotion()) this.#come(options.from)
		this.#measure()
	}

	destroy() {
		cancelAnimationFrame(this.#frame)
		this.#sizes.disconnect()
		this.#off.abort()
	}

	#come(from: number) {
		if (!from || this.#dishes.length < 3) return
		this.#now.at = this.#to - from
		this.#coming = true
		this.#spring = from > 1 ? SPRING.arrive : SPRING.follow
		this.#run()
	}

	step(by: 1 | -1) {
		this.#spring = SPRING.follow
		this.#go(this.#to + by)
	}

	/** Another one is in the middle now, and not by a finger here: it is simply there. */
	show(index: number) {
		if (index === this.#shown || this.#frame || this.#drag) return
		this.#shown = this.#to = this.#now.at = index
		this.#paint()
	}

	#go(to: number) {
		this.#to = to
		this.#coming = false
		if (prefersReducedMotion()) {
			this.#now = { at: to, speed: 0 }
			this.#paint()
		} else this.#run()
	}

	#measure() {
		const width = this.#wheel.clientWidth
		const { plates } = this.#options
		this.#size = this.#dishes[0]?.offsetWidth || 1
		const side = plates ? SIDE.plate : SIDE.photo
		const beside = (this.#size * (1 + side)) / 2
		// A plate's neighbour looks in from the edge of a narrow page; on a wide one they stand together.
		const edge = width / 2 - this.#size * 0.13 + (this.#size * side) / 2
		this.#gap = plates ? Math.min(Math.max(edge, beside + 8), beside * 1.25) : beside + 14
		this.#paint()
	}

	#paint() {
		const { plates, onShown } = this.#options
		const count = this.#dishes.length
		const side = plates ? SIDE.plate : SIDE.photo
		const width = this.#wheel.clientWidth
		for (const [index, dish] of this.#dishes.entries()) {
			const x = offsetOf(index, this.#now.at, count) * this.#gap
			const near = Math.min(Math.abs(x) / this.#gap, 1)
			dish.style.visibility = Math.abs(x) - this.#size / 2 > width / 2 + 20 ? "hidden" : ""
			// Going round, a few of them on a wide page would be seen to change sides.
			if (count > 2)
				dish.style.opacity = `${Math.min(1, (count / 2 - Math.abs(x / this.#gap)) * 2)}`
			dish.style.transform = `translate3d(${x}px,0,0) scale(${1 - (1 - side) * near})`
			const picture = dish.firstElementChild as HTMLElement | null
			if (plates && picture) picture.style.rotate = `${(x / (this.#size / 2)) * TURN}deg`
		}
		const shown = roundTo(Math.round(this.#now.at), count)
		// Coming in, they pass on their way to the one that is named already.
		if (shown === this.#shown || this.#coming) return
		this.#shown = shown
		onShown(shown, this.#to >= this.#now.at ? 1 : -1)
	}

	#run() {
		if (this.#frame) return
		this.#last = performance.now()
		this.#frame = requestAnimationFrame(this.#tick)
	}

	#tick = (time: number) => {
		const seconds = Math.min(0.032, (time - this.#last) / 1000 || 0.016)
		this.#last = time
		if (!this.#drag) this.#now = settle(this.#now, this.#to, seconds, this.#spring)
		const { at, speed } = this.#now
		if (!this.#drag && Math.abs(at - this.#to) < 0.0008 && Math.abs(speed) < 0.004) {
			this.#now = { at: this.#to, speed: 0 }
			this.#spring = SPRING.follow
			this.#frame = 0
			this.#coming = false
			return this.#paint()
		}
		this.#paint()
		this.#frame = requestAnimationFrame(this.#tick)
	}

	#down(event: PointerEvent) {
		if (event.button || this.#dishes.length < 2) return
		this.#coming = false
		const { clientX: x, timeStamp } = event
		this.#drag = { x, lastX: x, lastAt: timeStamp, from: this.#now.at, speed: 0, moved: 0 }
		this.#wheel.setPointerCapture(event.pointerId)
	}

	#move(event: PointerEvent) {
		const drag = this.#drag
		if (!drag) return
		const { clientX: x, timeStamp } = event
		const pace = (x - drag.lastX) / Math.max(1, timeStamp - drag.lastAt)
		drag.speed = drag.speed * 0.5 + pace * 0.5
		drag.lastX = x
		drag.lastAt = timeStamp
		drag.moved = Math.max(drag.moved, Math.abs(x - drag.x))
		this.#now = { at: drag.from - (x - drag.x) / this.#gap, speed: 0 }
		this.#paint()
	}

	#up(event: PointerEvent) {
		const drag = this.#drag
		if (!drag) return
		this.#drag = null
		this.#spring = SPRING.follow
		if (drag.moved < PRESS) {
			if (event.type === "pointercancel") return this.#go(Math.round(drag.from))
			// Pressed at the side: that one comes to the middle.
			const box = this.#wheel.getBoundingClientRect()
			const off = (event.clientX - box.left - box.width / 2) / this.#gap
			return this.#go(Math.round(drag.from) + (Math.abs(off) > 0.5 ? Math.sign(off) : 0))
		}
		const speed = (-drag.speed * 1000) / this.#gap
		this.#now.speed = speed
		this.#go(restAt({ at: this.#now.at, from: drag.from, speed }))
	}

	/** Two fingers sideways on a trackpad: one swipe, one dish. */
	#scroll(event: WheelEvent) {
		const { deltaX, deltaY, timeStamp } = event
		if (Math.abs(deltaX) < Math.abs(deltaY) || Math.abs(deltaX) < 8) return
		event.preventDefault()
		if (timeStamp - this.#wheeled < 260) return
		this.#wheeled = timeStamp
		this.step(deltaX > 0 ? 1 : -1)
	}
}
