// What a food scene is made of, and how things move in one: they fall, bounce, roll and wobble the
// way the real thing would. Plain functions of time, so a scene is the same on every play and its
// last moment is where it rests.

/** Where a sprite's middle is, in stage units, and how it is turned, sized and seen there. */
export interface Pose {
	x: number
	y: number
	/** Degrees. */
	turn?: number
	/** Across and up. */
	scale?: readonly [number, number]
	opacity?: number
}

export interface Sprite {
	/** public/art/still-lifes/<src>.webp */
	src: string
	/** In stage units. */
	w: number
	h: number
}

export interface FoodScene {
	stage: { width: number; height: number }
	/** How long it plays. The pose at the end is where it rests: it must be true of the screen. */
	seconds: number
	/** Back to front. */
	sprites: Record<string, Sprite>
	/** Every sprite's place, `t` seconds in. */
	at(t: number): Record<string, Pose>
	/** It goes over and over while Buna works; its end meets its start. */
	loops?: boolean
	/** Something goes out at the right: that edge is soft. */
	leaves?: boolean
}

export const between = (a: number, b: number, share: number) => a + (b - a) * share

/** How far `t` is from `from` to `to`, 0 to 1. */
export const part = (t: number, from: number, to: number) =>
	Math.min(1, Math.max(0, (t - from) / (to - from)))

export const slowing = (share: number) => 1 - (1 - share) ** 3
export const gathering = (share: number) => share * share
export const smooth = (share: number) =>
	share < 0.5 ? 4 * share ** 3 : 1 - (2 - 2 * share) ** 3 / 2
/** When `smooth` gets to a value. */
export const smoothAt = (value: number) =>
	value < 0.5 ? Math.cbrt(value / 4) : 1 - Math.cbrt(2 * (1 - value)) / 2

/** A knock dying away: 0 before `t`, then swinging within -1 and 1. */
export const wobble = (t: number, speed: number, damping: number) =>
	t < 0 ? 0 : Math.exp(-damping * t) * Math.sin(speed * t)

const GRAVITY = 2400

/** How long something let go at `height` takes to land. */
export const landing = (height: number) => Math.sqrt((2 * height) / GRAVITY)

/** How high it still is: `height` until let go at 0, then down, bouncing off with `bounce` of its speed. */
export function falling(t: number, height: number, bounce: number): number {
	if (t <= 0) return height
	const down = landing(height)
	if (t < down) return height - (GRAVITY * t * t) / 2
	let since = t - down
	let speed = GRAVITY * down * bounce
	for (let hop = 0; hop < 4; hop++) {
		const air = (2 * speed) / GRAVITY
		if (since < air) return speed * since - (GRAVITY * since * since) / 2
		since -= air
		speed *= bounce
	}
	return 0
}

/** Trembling harder and hopping as `heat` goes from 0 to 1: a kernel about to pop. */
export const trembling = (t: number, heat: number) => ({
	x: heat * 2.4 * Math.sin(t * 61),
	up: heat * 8 * Math.abs(Math.sin(t * 19)),
	turn: heat * 9 * Math.sin(t * 47),
})
