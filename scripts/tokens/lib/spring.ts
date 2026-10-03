// SwiftUI springs, converted for the browser without approximating the physics (plan 1.10, ADR 0008).
//
// SwiftUI `spring(response r, dampingFraction ζ)` is a unit-mass damped oscillator with
// stiffness (2π/r)² and damping 4πζ/r. `.snappy(duration: d)` is the same spring with response d
// and bounce 0.15 (ζ = 0.85). The browser gets two conversions of one curve:
//   - the motion library: the same stiffness and damping, mass 1 (motion integrates the same ODE);
//   - CSS: a `linear()` easing sampled from the exact step response over its settle time, with the
//     settle time as the transition duration.

export interface SwiftSpring {
	response: number
	dampingFraction: number
}

export interface PhysicsSpring {
	stiffness: number
	damping: number
	mass: 1
}

/** |x(t) − 1| stays below this after the settle time (the curve is visually still). */
export const SETTLE_EPSILON = 0.001

export function toPhysics({ response, dampingFraction }: SwiftSpring): PhysicsSpring {
	const round = (n: number, places: number) => Math.round(n * 10 ** places) / 10 ** places
	return {
		stiffness: round(((2 * Math.PI) / response) ** 2, 2),
		damping: round((4 * Math.PI * dampingFraction) / response, 3),
		mass: 1,
	}
}

/** The analytic step response x(t) of an under-damped SwiftUI spring, t in seconds. */
export function stepResponse({ response, dampingFraction: z }: SwiftSpring, t: number): number {
	const w0 = (2 * Math.PI) / response
	if (z >= 1) return 1 - Math.exp(-w0 * t) * (1 + w0 * t)
	const wd = w0 * Math.sqrt(1 - z * z)
	return (
		1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + (z / Math.sqrt(1 - z * z)) * Math.sin(wd * t))
	)
}

/** Seconds until the curve stays within SETTLE_EPSILON of 1 (scanned at 0.1 ms). */
export function settleTime(spring: SwiftSpring): number {
	let last = 0
	const limit = spring.response * 6
	for (let t = 0; t <= limit; t += 0.0001)
		if (Math.abs(stepResponse(spring, t) - 1) > SETTLE_EPSILON) last = t
	return Math.round(last * 1000) / 1000
}

/** Number of samples in each generated `linear()` curve. Enough that straight segments between
 * them stay within 0.01 of the true curve (the parity test checks 400 points in between). */
export const LINEAR_SAMPLES = 48

/** CSS `linear()` over [0, settleTime]: equally spaced samples of the exact step response. */
export function linearEasing(spring: SwiftSpring): string {
	const settle = settleTime(spring)
	const points: string[] = []
	for (let i = 0; i < LINEAR_SAMPLES; i++) {
		const t = (settle * i) / (LINEAR_SAMPLES - 1)
		const x = i === LINEAR_SAMPLES - 1 ? 1 : stepResponse(spring, t)
		points.push(String(Math.round(x * 10000) / 10000))
	}
	return `linear(${points.join(", ")})`
}

/** Evaluates a CSS `linear()` easing with equally spaced points at progress p ∈ [0, 1]. */
export function evaluateLinear(css: string, p: number): number {
	const values = (css.match(/linear\(([^)]*)\)/)?.[1] ?? "").split(",").map((v) => Number(v.trim()))
	const segments = values.length - 1
	const at = Math.min(Math.max(p, 0), 1) * segments
	const i = Math.min(Math.floor(at), segments - 1)
	const a = values[i] ?? 0
	const b = values[i + 1] ?? 1
	return a + (b - a) * (at - i)
}
