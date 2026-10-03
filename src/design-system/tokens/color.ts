// Colour arithmetic the design system needs at build time and in tests: sRGB hex, `color-mix(in
// srgb)` and alpha compositing exactly as the browser does them, and the WCAG 2 contrast ratio.
// Pure, no DOM. The Contrast story uses it to measure what actually rendered.

export type RGB = readonly [number, number, number]

export function parseHex(hex: string): RGB {
	const h = hex.replace("#", "")
	if (!/^[0-9a-f]{6}$/i.test(h)) throw new Error(`not a #RRGGBB colour: ${hex}`)
	return [0, 2, 4].map((i) => Number.parseInt(h.slice(i, i + 2), 16)) as unknown as RGB
}

export function toHex([r, g, b]: RGB): string {
	return `#${[r, g, b]
		.map((c) =>
			Math.round(Math.min(255, Math.max(0, c)))
				.toString(16)
				.padStart(2, "0"),
		)
		.join("")
		.toUpperCase()}`
}

/** `color-mix(in srgb, a p%, b)`: a straight per-channel blend (both colours opaque). */
export function mix(a: RGB, b: RGB, pOfA: number): RGB {
	return [0, 1, 2].map(
		(i) => (a[i] as number) * pOfA + (b[i] as number) * (1 - pOfA),
	) as unknown as RGB
}

/** `fg` at `alpha` painted over an opaque `bg`. */
export function over(fg: RGB, alpha: number, bg: RGB): RGB {
	return mix(fg, bg, alpha)
}

function channel(c: number): number {
	const s = c / 255
	return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}

export function luminance([r, g, b]: RGB): number {
	return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

/** WCAG 2.x contrast ratio, rounded to 2 decimals the way the pair tables record it. */
export function contrast(a: RGB, b: RGB): number {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
	return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100
}

/** Parses `rgb(r g b / a)`, `rgb(r, g, b)`, `rgba(…)` or `#RRGGBB` as computed styles report them. */
export function parseCssColor(value: string): { rgb: RGB; alpha: number } {
	if (value.startsWith("#")) return { rgb: parseHex(value), alpha: 1 }
	const nums = value.match(/[\d.]+/g)?.map(Number) ?? []
	if (value.startsWith("color(srgb")) {
		const [r = 0, g = 0, b = 0, a = 1] = nums
		return { rgb: [r * 255, g * 255, b * 255], alpha: a }
	}
	const [r = 0, g = 0, b = 0, a = 1] = nums
	return { rgb: [r, g, b], alpha: a }
}
