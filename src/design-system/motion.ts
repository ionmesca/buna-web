// Motion for code that cannot use a CSS token (the motion library, WAAPI, canvas). Values come from
// the generated tokens, so they stay native: springs are exact physics, durations raw ms.
// CSS is the default (transitions on stable nodes, Base UI data-starting-style / data-ending-style);
// reach for this module only when CSS cannot express the motion.
import { type RefObject, useLayoutEffect, useRef, useSyncExternalStore } from "react"
import { durations, settle, springs, webDurations } from "./tokens/tokens.gen"

export { durations, webDurations }

export type SpringName = keyof typeof springs

/** A motion-library spring transition: `{ type: "spring", stiffness, damping, mass: 1 }`. */
export function spring(name: SpringName) {
	return { type: "spring" as const, ...springs[name] }
}

/** The settle time (ms) of a spring: what a CSS transition pairs with `ease-snappy`. */
export function settleMs(name: SpringName): number {
	return settle[name]
}

const REDUCE = "(prefers-reduced-motion: reduce)"

function subscribe(onChange: () => void) {
	const query = window.matchMedia(REDUCE)
	query.addEventListener("change", onChange)
	return () => query.removeEventListener("change", onChange)
}

/** True when the person asked for reduced motion. Movement becomes a 150 ms fade, loops stop. */
export function useReducedMotion(): boolean {
	return useSyncExternalStore(
		subscribe,
		() => window.matchMedia(REDUCE).matches,
		() => false,
	)
}

/** Non-hook read for imperative code (WAAPI, canvas schedulers). */
export function prefersReducedMotion(): boolean {
	return typeof window !== "undefined" && window.matchMedia(REDUCE).matches
}

/** Fades `ref` in when `value` becomes another one: the same place now shows another thing (a meal
 *  swapped for another). Never on the first paint. */
export function useFadeOnChange(ref: RefObject<HTMLElement | null>, value: unknown): void {
	const shown = useRef(value)
	useLayoutEffect(() => {
		if (shown.current === value) return
		shown.current = value
		ref.current?.animate([{ opacity: 0 }, {}], { duration: durations.color, easing: "ease-out" })
	}, [ref, value])
}
